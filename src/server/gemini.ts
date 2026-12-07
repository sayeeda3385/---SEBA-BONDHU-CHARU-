import { GoogleGenAI, Type } from '@google/genai';
import {
  isProviderInLocationScope,
  matchesServiceLocationFilter,
  normalizeSearchText,
  searchLocations,
} from '../lib/domain';
import type { ProviderProfile, ServiceLocationType } from '../lib/types';
import { getDb, persistDb } from './store';

const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.0-flash';
const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 6;
const MAX_HISTORY_TEXT_LENGTH = 500;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'seba-bondhu-charu' } },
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

function sanitizeProvider(provider: ProviderProfile): ProviderProfile {
  // The AI response is also a public response. Never expose phone numbers,
  // user IDs, staff lists, or other internal fields through this endpoint.
  return {
    id: provider.id,
    entityKind: provider.entityKind,
    displayName: provider.displayName,
    shopName: provider.shopName,
    shopType: provider.shopType,
    bioBn: provider.bioBn,
    bioEn: provider.bioEn,
    categoryIds: provider.categoryIds,
    skills: provider.skills,
    experienceYears: provider.experienceYears,
    serviceMode: provider.serviceMode,
    divisionId: provider.divisionId,
    districtId: provider.districtId,
    upazilaId: provider.upazilaId,
    policeStationId: provider.policeStationId,
    unionOrAreaId: provider.unionOrAreaId,
    addressBn: provider.addressBn,
    addressEn: provider.addressEn,
    lat: provider.lat,
    lng: provider.lng,
    coordinateAccuracy: provider.coordinateAccuracy,
    serviceAreaIds: provider.serviceAreaIds,
    maxTravelRadiusKm: provider.maxTravelRadiusKm,
    travelFeeBase: provider.travelFeeBase,
    travelFeePolicy: provider.travelFeePolicy,
    baseRate: provider.baseRate,
    quotationPolicy: provider.quotationPolicy,
    openingHours: provider.openingHours,
    appointmentRequired: provider.appointmentRequired,
    availableNow: provider.availableNow,
    workingDays: provider.workingDays,
    verificationStatus: provider.verificationStatus,
    source: provider.source,
    ratingAvg: provider.ratingAvg,
    reviewCount: provider.reviewCount,
    completedJobs: provider.completedJobs,
    createdAt: provider.createdAt,
    updatedAt: provider.updatedAt,
  } as ProviderProfile;
}

function inferLanguage(message: string): 'bn' | 'en' {
  return /[\u0980-\u09FF]/.test(message) ? 'bn' : 'en';
}

function inferIntent(message: string, db: ReturnType<typeof getDb>): ExtractedSearchIntent {
  const query = normalizeSearchText(message);
  const activeCategories = db.categories.filter((c) => c.status === 'active');
  const categoryAliases: Record<string, string[]> = {
    electrical: ['electrician', 'electrical', 'ইলেকট্রিশিয়ান', 'ইলেকট্রিশিয়ান', 'বিদ্যুৎ', 'ইলেকট্রিক'],
    electrician: ['electrician', 'electrical', 'ইলেকট্রিশিয়ান', 'ইলেকট্রিশিয়ান', 'বিদ্যুৎ', 'ইলেকট্রিক'],
    plumber: ['plumber', 'plumbing', 'প্লাম্বার', 'পানির মিস্ত্রি', 'স্যানিটারি'],
    carpenter: ['carpenter', 'কাঠমিস্ত্রি', 'কাঠের মিস্ত্রি'],
    ac_repair: ['ac repair', 'air conditioner', 'এসি', 'এয়ার কন্ডিশনার', 'এয়ার কন্ডিশনার'],
    painter: ['painter', 'painting', 'রং মিস্ত্রি', 'পেইন্টার', 'রং'],
    mechanic: ['mechanic', 'মেকানিক', 'গাড়ি মেরামত', 'গাড়ি মেরামত', 'বাইক মেরামত'],
  };
  const categorySlugs = activeCategories
    .filter((category) => {
      const candidates = [category.slug, category.nameBn, category.nameEn, ...(categoryAliases[category.slug] || [])];
      return candidates.some((candidate) => candidate && query.includes(normalizeSearchText(candidate)));
    })
    .map((category) => category.slug);

  const locationCandidates = db.locations
    .filter((location) => location.status === 'active')
    .flatMap((location) => [location.nameBn, location.nameEn, ...location.aliases]
      .filter((candidate) => candidate && normalizeSearchText(candidate).length >= 3)
      .map((candidate) => ({ candidate, length: normalizeSearchText(candidate).length })));
  locationCandidates.sort((a, b) => b.length - a.length);
  const locationQuery = locationCandidates.find((item) => query.includes(normalizeSearchText(item.candidate)))?.candidate || '';

  const home = /বাসায়|বাড়িতে|বাড়িতে|home|at home|বাসা/.test(query);
  const shop = /দোকানে|শপে|shop|store|workshop/.test(query);
  const serviceMode: ExtractedSearchIntent['serviceMode'] = home && shop ? 'both' : home ? 'home' : shop ? 'shop' : 'all';
  const missingCategory = categorySlugs.length === 0;
  const missingLocation = !locationQuery;
  const language = inferLanguage(message);
  const clarifyingQuestions = missingCategory || missingLocation
    ? [language === 'bn'
        ? `আপনার কোন সেবা এবং কোন এলাকায় প্রয়োজন? উদাহরণ: “কোতোয়ালি এলাকায় বাসায় ইলেকট্রিশিয়ান দরকার।”`
        : 'Which service do you need, and in which area? Example: “I need an electrician at home in Kotwali.”']
    : [];

  return {
    categorySlugs,
    locationQuery,
    serviceMode,
    needsClarification: clarifyingQuestions.length > 0,
    clarifyingQuestions,
    language,
  };
}

function safeHistory(history: { role: 'user' | 'assistant'; text: string }[] | undefined) {
  return (Array.isArray(history) ? history : [])
    .slice(-MAX_HISTORY_TURNS)
    .filter((turn) => turn && (turn.role === 'user' || turn.role === 'assistant') && typeof turn.text === 'string')
    .map((turn) => ({ role: turn.role, text: turn.text.slice(0, MAX_HISTORY_TEXT_LENGTH) }));
}

async function generateWithFallback<T>(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>,
): Promise<{ response: T; model: string }> {
  let firstError: unknown;
  for (const model of [...new Set([PRIMARY_MODEL, FALLBACK_MODEL])]) {
    try {
      const response = await ai.models.generateContent({ model, contents, config });
      return { response: response as T, model };
    } catch (error) {
      firstError = error;
    }
  }
  throw firstError instanceof Error ? firstError : new Error('AI provider unavailable');
}

function buildLocalReply(
  message: string,
  intent: ExtractedSearchIntent,
  matchedProviders: ProviderProfile[],
  locationLabel: string | null,
): string {
  if (intent.clarifyingQuestions.length > 0) return intent.clarifyingQuestions[0];
  if (matchedProviders.length === 0) {
    return intent.language === 'bn'
      ? 'দুঃখিত, এই মুহূর্তে আপনার সেবা ও এলাকার সঙ্গে মিলে কোনো verified provider পাওয়া যায়নি। অন্য এলাকা বা service mode দিয়ে খুঁজুন, অথবা Customer Care-এ যোগাযোগ করুন।'
      : 'No verified provider matched your service and area. Try another area or service mode, or contact Customer Care.';
  }
  const names = matchedProviders.slice(0, 3).map((provider) => `${provider.displayName} (৳${provider.baseRate} থেকে)`).join(', ');
  return intent.language === 'bn'
    ? `${locationLabel ? `${locationLabel} এলাকায় ` : ''}${matchedProviders.length}টি verified provider পাওয়া গেছে: ${names}। নিচে থেকে বিস্তারিত দেখে quotation নিয়ে booking নিশ্চিত করুন।`
    : `${matchedProviders.length} verified provider(s) found${locationLabel ? ` around ${locationLabel}` : ''}: ${names}. Review the details and confirm a quotation before booking.`;
}

export async function runGroundedAiAssistant(params: {
  message: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
}): Promise<AiAssistantResult> {
  const message = params.message.trim().slice(0, MAX_MESSAGE_LENGTH);
  const db = getDb();

  if (!message) throw new Error('Please enter a message.');

  // Approved OTP-free password recovery help. This deterministic safety response
  // deliberately has no access to private notes, credentials, codes or reset grants.
  if (/password|পাসওয়ার্ড|পাসওয়ার্ড|recovery code|রিকভারি কোড|account recovery|অ্যাকাউন্ট পুনরুদ্ধার|লগইন করতে পারছি না/i.test(message)) {
    const bn = inferLanguage(message) === 'bn';
    const reply = bn
      ? 'সেবা বন্ধু চারুতে SMS/Email/ফোন OTP ব্যবহার করা হয় না। পাসওয়ার্ড ভুলে গেলে লগইন স্ক্রিনের “রিকভারি” থেকে (১) আগে থেকে সংরক্ষিত একবার-ব্যবহারযোগ্য Recovery Code দিয়ে নতুন পাসওয়ার্ড দিন, অথবা (২) Recovery Code না থাকলে Creator/Admin সহায়তার অনুরোধ পাঠান। Recovery Code, পাসওয়ার্ড, reset link/token বা পরিচয়পত্রের ছবি কখনো AI চ্যাটে পাঠাবেন না। AI সহকারী পরিচয় যাচাই, অনুমোদন বা পাসওয়ার্ড পরিবর্তন করতে পারে না। Creator/Admin পরিচয়ের ক্ষেত্রে Creator-এর তত্ত্বাবধান আবশ্যক; Creator অ্যাকাউন্টের জন্য আলাদা মালিকানা যাচাই প্রক্রিয়া প্রয়োজন।'
      : 'SEBA BONDHU CHARU does not use SMS, email or phone OTP. Use the Recovery screen to reset with a previously saved single-use Recovery Code, or request Creator/Admin assistance if you have no code. Never share a recovery code, password, reset link/token or identity document in AI chat. The assistant cannot verify identity, approve recovery or change passwords. Elevated accounts require Creator oversight; Creator recovery needs a separate ownership-verification process.';
    return { reply, matchedProviders: [], matchedCategoryIds: [], matchedLocationLabel: null, escalateToSupport: true, clarifyingQuestions: [], detectedServiceMode: 'all' };
  }
  if (!db.systemConfig.aiEnabled) {
    return { reply: 'এই মুহূর্তে AI সহকারী অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে। অনুগ্রহ করে সরাসরি সার্চ ব্যবহার করুন অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।', matchedProviders: [], matchedCategoryIds: [], matchedLocationLabel: null, escalateToSupport: true, clarifyingQuestions: [], detectedServiceMode: 'all' };
  }
  if (db.systemConfig.aiTokensUsedToday >= db.systemConfig.aiDailyBudgetTokens) {
    return { reply: 'দৈনিক AI ব্যবহারের সীমা পূর্ণ হয়েছে। অনুগ্রহ করে সরাসরি ক্যাটাগরি ও লোকেশন ফিল্টার দিয়ে প্রোভাইডার খুঁজুন বা কাস্টমার কেয়ার টিকেট খুলুন।', matchedProviders: [], matchedCategoryIds: [], matchedLocationLabel: null, escalateToSupport: true, clarifyingQuestions: [], detectedServiceMode: 'all' };
  }

  const activeCategories = db.categories.filter((c) => c.status === 'active');
  const ai = getAiClient();
  const fallbackIntent = inferIntent(message, db);
  let intent = fallbackIntent;
  let aiUsed = false;

  if (ai) {
    try {
      const categoryCatalogSummary = activeCategories.map((c) => `${c.slug} (${c.nameBn} / ${c.nameEn})`).join(', ');
      const intentResult = await generateWithFallback<{ text?: string }>(ai,
        `User message: ${JSON.stringify(message)}\nRecent context: ${JSON.stringify(safeHistory(params.history))}\nAvailable category slugs: ${categoryCatalogSummary}`,
        {
          systemInstruction: 'Extract service search intent for SEBA BONDHU. Map Bangla, English, or Banglish to available category slugs and location. serviceMode is home, shop, both, or all. Ask one concise clarification only when service or location is missing.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              categorySlugs: { type: Type.ARRAY, items: { type: Type.STRING } },
              locationQuery: { type: Type.STRING },
              serviceMode: { type: Type.STRING, enum: ['home', 'shop', 'both', 'all'] },
              needsClarification: { type: Type.BOOLEAN },
              clarifyingQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              language: { type: Type.STRING, enum: ['bn', 'en'] },
            },
          },
        });
      if (intentResult.response.text) intent = { ...fallbackIntent, ...JSON.parse(intentResult.response.text) };
      aiUsed = true;
    } catch {
      intent = fallbackIntent;
    }
  }

  const matchedCatIds = activeCategories.filter((category) => {
    if (intent.categorySlugs.includes(category.slug)) return true;
    const qNorm = normalizeSearchText(message);
    return qNorm.includes(normalizeSearchText(category.nameBn)) || qNorm.includes(normalizeSearchText(category.nameEn));
  }).map((category) => category.id);
  const locMatches = intent.locationQuery ? searchLocations(db.locations, intent.locationQuery) : [];
  const primaryLoc = locMatches[0]?.location || null;
  const matchedProviders = db.providers.filter((provider) => {
    if (provider.verificationStatus === 'suspended' || provider.verificationStatus === 'rejected') return false;
    if (matchedCatIds.length > 0 && !provider.categoryIds.some((id) => matchedCatIds.includes(id))) return false;
    if (!matchesServiceLocationFilter(provider.serviceMode, intent.serviceMode)) return false;
    if (primaryLoc && !isProviderInLocationScope(provider, primaryLoc)) return false;
    return true;
  });

  const publicProviders = matchedProviders.slice(0, 6).map(sanitizeProvider);
  let reply = buildLocalReply(message, intent, matchedProviders, locMatches[0]?.displayBn || null);

  if (ai && !intent.needsClarification) {
    try {
      const groundedContext = {
        query: message,
        detectedLocation: locMatches[0]?.displayBn || null,
        detectedServiceMode: intent.serviceMode,
        matchedCategories: activeCategories.filter((c) => matchedCatIds.includes(c.id)).map((c) => ({ nameBn: c.nameBn, nameEn: c.nameEn })),
        providersFoundCount: matchedProviders.length,
        providers: matchedProviders.slice(0, 5).map((provider) => ({ name: provider.displayName, serviceMode: provider.serviceMode, address: provider.addressBn, baseRateBDT: provider.baseRate, travelFeeBDT: provider.travelFeeBase, rating: provider.reviewCount > 0 ? provider.ratingAvg : 'নতুন প্রোভাইডার', reviewCount: provider.reviewCount, verified: provider.verificationStatus === 'verified', availableNow: provider.availableNow })),
      };
      const replyResult = await generateWithFallback<{ text?: string }>(ai,
        `User question: ${JSON.stringify(message)}\nVerified database results: ${JSON.stringify(groundedContext)}`,
        { systemInstruction: 'Reply concisely in the user language. Mention only providers, rates, ratings, availability and locations present in Verified database results. Never claim booking or payment completion. Tell the customer to review the quotation and confirm booking themselves.' });
      if (replyResult.response.text?.trim()) reply = replyResult.response.text.trim();
      aiUsed = true;
    } catch {
      // Keep the deterministic, database-grounded reply.
    }
  }

  if (aiUsed) {
    db.systemConfig.aiTokensUsedToday += 650;
    persistDb();
  }
  return {
    reply,
    matchedProviders: publicProviders,
    matchedCategoryIds: matchedCatIds,
    matchedLocationLabel: locMatches[0]?.displayBn || null,
    escalateToSupport: matchedProviders.length === 0 || intent.needsClarification,
    clarifyingQuestions: intent.clarifyingQuestions || [],
    detectedServiceMode: intent.serviceMode,
  };
}
