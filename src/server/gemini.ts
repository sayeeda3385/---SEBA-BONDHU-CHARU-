import { GoogleGenAI, Type } from '@google/genai';
import {
  isProviderInLocationScope,
  matchesServiceLocationFilter,
  normalizeSearchText,
  searchLocations,
} from '../lib/domain';
import type { ProviderProfile, ServiceLocationType } from '../lib/types';
import { getDb, persistDb } from './store';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AiAssistantResult {
  reply: string;
  matchedProviders: ProviderProfile[];
  matchedCategoryIds: string[];
  matchedLocationLabel: string | null;
  escalateToSupport: boolean;
  clarifyingQuestions: string[];
  detectedServiceMode: ServiceLocationType | 'all';
}

interface ExtractedSearchIntent {
  categorySlugs: string[];
  locationQuery: string;
  serviceMode: 'home' | 'shop' | 'both' | 'all';
  needsClarification: boolean;
  clarifyingQuestions: string[];
  language: 'bn' | 'en';
}

export async function runGroundedAiAssistant(params: {
  message: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
}): Promise<AiAssistantResult> {
  const db = getDb();

  if (!db.systemConfig.aiEnabled) {
    return {
      reply:
        'এই মুহূর্তে AI সহকারী অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে। অনুগ্রহ করে সরাসরি সার্চ ব্যবহার করুন অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।',
      matchedProviders: [],
      matchedCategoryIds: [],
      matchedLocationLabel: null,
      escalateToSupport: true,
      clarifyingQuestions: [],
      detectedServiceMode: 'all',
    };
  }

  if (db.systemConfig.aiTokensUsedToday >= db.systemConfig.aiDailyBudgetTokens) {
    return {
      reply:
        'দৈনিক AI ব্যবহারের সীমা পূর্ণ হয়েছে। অনুগ্রহ করে সরাসরি ক্যাটাগরি ও লোকেশন ফিল্টার দিয়ে প্রোভাইডার খুঁজুন বা কাস্টমার কেয়ার টিকেট খুলুন।',
      matchedProviders: [],
      matchedCategoryIds: [],
      matchedLocationLabel: null,
      escalateToSupport: true,
      clarifyingQuestions: [],
      detectedServiceMode: 'all',
    };
  }

  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }

  const activeCategories = db.categories.filter((c) => c.status === 'active');
  const categoryCatalogSummary = activeCategories
    .map((c) => `${c.slug} (${c.nameBn} / ${c.nameEn})`)
    .join(', ');

  // Step 1: Extract structured intent from user's Bangla/English/mixed query
  const intentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `User message: "${params.message}"\nRecent context: ${JSON.stringify((params.history || []).slice(-4))}\nAvailable category slugs: ${categoryCatalogSummary}`,
    config: {
      systemInstruction:
        'You extract structured search intent for SEBA BONDHU (CHARU), a Bangladesh local service marketplace. Map Bangla, English, or Banglish terms (e.g. mistri, electrician, kotwali, fatepur, bashay, dokane) to available category slugs, a clean location keyword if mentioned, and serviceMode (home if customer wants worker at home/বাসায়, shop if going to shop/দোকানে, both if explicitly both, otherwise all). Ask clarifying questions only if location or service category is completely missing.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          categorySlugs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          locationQuery: { type: Type.STRING },
          serviceMode: {
            type: Type.STRING,
            enum: ['home', 'shop', 'both', 'all'],
          },
          needsClarification: { type: Type.BOOLEAN },
          clarifyingQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          language: {
            type: Type.STRING,
            enum: ['bn', 'en'],
          },
        },
      },
    },
  });

  let intent: ExtractedSearchIntent = {
    categorySlugs: [],
    locationQuery: '',
    serviceMode: 'all',
    needsClarification: false,
    clarifyingQuestions: [],
    language: /[\u0980-\u09FF]/.test(params.message) ? 'bn' : 'en',
  };

  try {
    if (intentResponse.text) {
      intent = { ...intent, ...JSON.parse(intentResponse.text) };
    }
  } catch {
    // Fallback to safe defaults if JSON parse fails
  }

  // Step 2: Query REAL database records — never fabricate providers, ratings, or prices
  const matchedCatIds = activeCategories
    .filter((c) => {
      if (intent.categorySlugs.includes(c.slug)) return true;
      const qNorm = normalizeSearchText(params.message);
      return qNorm.includes(normalizeSearchText(c.nameBn)) || qNorm.includes(normalizeSearchText(c.nameEn));
    })
    .map((c) => c.id);

  const locMatches = intent.locationQuery
    ? searchLocations(db.locations, intent.locationQuery)
    : [];
  const primaryLoc = locMatches[0]?.location || null;

  const matchedProviders = db.providers.filter((p) => {
    if (p.verificationStatus === 'suspended' || p.verificationStatus === 'rejected') return false;
    if (matchedCatIds.length > 0 && !p.categoryIds.some((cid) => matchedCatIds.includes(cid))) {
      return false;
    }
    if (!matchesServiceLocationFilter(p.serviceMode, intent.serviceMode)) {
      return false;
    }
    if (primaryLoc && !isProviderInLocationScope(p, primaryLoc)) {
      return false;
    }
    return true;
  });

  // Step 3: Generate grounded natural reply using ONLY verified DB records
  const groundedContext = {
    query: params.message,
    detectedLocation: locMatches[0]?.displayBn || null,
    detectedServiceMode: intent.serviceMode,
    matchedCategories: activeCategories
      .filter((c) => matchedCatIds.includes(c.id))
      .map((c) => ({ nameBn: c.nameBn, nameEn: c.nameEn })),
    providersFoundCount: matchedProviders.length,
    providers: matchedProviders.slice(0, 5).map((p) => ({
      name: p.displayName,
      serviceMode: p.serviceMode,
      address: p.addressBn,
      baseRateBDT: p.baseRate,
      travelFeeBDT: p.travelFeeBase,
      rating: p.reviewCount > 0 ? p.ratingAvg : 'নতুন প্রোভাইডার',
      reviewCount: p.reviewCount,
      verified: p.verificationStatus === 'verified',
    })),
    clarifyingQuestions: intent.clarifyingQuestions,
  };

  const replyResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `User question: "${params.message}"\nVerified database results: ${JSON.stringify(groundedContext)}`,
    config: {
      systemInstruction:
        'You are the সেবা বন্ধু (চারু) - SEBA BONDHU (CHARU) service assistant in Bangladesh. Reply concisely in the user’s language (Bangla or English or helpful mixed Bangla). CRITICAL RULES: (1) Mention ONLY providers, rates, ratings, and locations present in the Verified database results JSON. NEVER invent or hallucinate any worker, shop, rating, or price. (2) If providersFoundCount is 0, clearly state no exact match was found in the database, suggest broadening the location/service mode or escalating to Customer Care. (3) Remind the user to review the quotation and confirm the booking themselves—never claim to have completed a booking automatically.',
    },
  });

  db.systemConfig.aiTokensUsedToday += 650;
  persistDb();

  const replyText =
    replyResponse.text?.trim() ||
    (matchedProviders.length > 0
      ? `আপনার চাহিদা অনুযায়ী ${matchedProviders.length}টি সার্ভিস প্রোভাইডার পাওয়া গেছে। নিচে থেকে বিস্তারিত দেখে বুকিং অনুরোধ পাঠাতে পারেন।`
      : 'দুঃখিত, এই মুহূর্তে ডাটাবেজে আপনার নির্দিষ্ট এলাকা ও সেবার সাথে মিলে এমন প্রোভাইডার পাওয়া যায়নি। এলাকা পরিবর্তন করে খুঁজুন অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।');

  return {
    reply: replyText,
    matchedProviders: matchedProviders.slice(0, 6),
    matchedCategoryIds: matchedCatIds,
    matchedLocationLabel: locMatches[0]?.displayBn || null,
    escalateToSupport: matchedProviders.length === 0,
    clarifyingQuestions: intent.clarifyingQuestions || [],
    detectedServiceMode: intent.serviceMode,
  };
}
