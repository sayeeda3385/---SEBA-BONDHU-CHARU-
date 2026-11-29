import { GoogleGenAI } from '@google/genai';
import { isProviderInLocationScope, matchesServiceLocationFilter, normalizeSearchText, searchLocations } from '../lib/domain';
import type { ProviderProfile, ServiceLocationType } from '../lib/types';
import { getDb, persistDb } from './store';

const PRIMARY_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({ apiKey });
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

function makeResult(reply: string, extra: Partial<AiAssistantResult> = {}): AiAssistantResult {
  return { reply, matchedProviders: [], matchedCategoryIds: [], matchedLocationLabel: null,
    escalateToSupport: false, clarifyingQuestions: [], detectedServiceMode: 'all', ...extra };
}

function detectMode(message: string): ServiceLocationType | 'all' {
  const q = normalizeSearchText(message);
  const home = /(বাসা|বাড়ি|বাড়ি|বাসায়|হোম|home)/i.test(q);
  const shop = /(দোকান|ওয়ার্কশপ|shop|workshop)/i.test(q);
  if (home && shop) return 'both';
  if (home) return 'home';
  if (shop) return 'shop';
  return 'all';
}

function detectCategory(message: string, categories: ReturnType<typeof getDb>['categories']) {
  const q = normalizeSearchText(message);
  const synonyms: Record<string, string[]> = {
    electrician: ['ইলেকট্রিশিয়ান', 'ইলেকট্রিশিয়ান', 'ইলেকট্রিক', 'electrician', 'বিদ্যুৎ', 'ওয়্যারিং'],
    plumber: ['প্লাম্বার', 'প্লাম্বিং', 'পাইপ', 'plumber', 'plumbing'],
    ac: ['এসি', 'এয়ার কন্ডিশনার', 'air conditioner', 'ac technician'],
    mechanic: ['মেকানিক', 'গাড়ি মেরামত', 'mechanic'],
    cleaner: ['ক্লিনার', 'পরিষ্কার', 'cleaner', 'cleaning'],
  };
  return categories.filter((c) => [c.slug, c.nameBn, c.nameEn, ...(synonyms[c.slug] || [])]
    .some((v) => { const n = normalizeSearchText(v); return n.length > 1 && q.includes(n); }));
}

function detectLocation(message: string, locations: ReturnType<typeof getDb>['locations']) {
  const q = normalizeSearchText(message);
  const direct = locations.filter((loc) => [loc.nameBn, loc.nameEn, ...loc.aliases]
    .some((name) => { const n = normalizeSearchText(name); return n.length > 1 && q.includes(n); }))
    .sort((a, b) => Math.max(b.nameBn.length, b.nameEn.length) - Math.max(a.nameBn.length, a.nameEn.length))[0];
  return direct || searchLocations(locations, message)[0]?.location || null;
}

async function generateGroundedReply(ai: GoogleGenAI, prompt: string): Promise<string | null> {
  for (const model of [...new Set([PRIMARY_MODEL, FALLBACK_MODEL])]) {
    try {
      const response = await ai.models.generateContent({
        model, contents: prompt,
        config: { systemInstruction: 'তুমি সেবা বন্ধু (চারু), বাংলাদেশের স্থানীয় সেবা মার্কেটপ্লেসের সহকারী। সংক্ষিপ্ত ও ভদ্র বাংলায় উত্তর দাও। শুধু দেওয়া যাচাইকৃত ডাটাবেস তথ্য ব্যবহার করবে। কোনো কর্মী, দোকান, মূল্য, রেটিং বা বুকিং বানিয়ে বলবে না।' },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('Gemini generation failed for configured model; trying fallback.', error instanceof Error ? error.message : 'unknown error');
    }
  }
  return null;
}

export async function runGroundedAiAssistant(params: {
  message: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
}): Promise<AiAssistantResult> {
  const db = getDb();
  const message = params.message.trim();
  if (!message) return makeResult('আপনার প্রশ্নটি লিখুন।');

  if (!db.systemConfig.aiEnabled) {
    return makeResult('এই মুহূর্তে AI সহকারী অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে। সরাসরি সার্চ ব্যবহার করুন অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।', { escalateToSupport: true });
  }

  if (/(তোমার নাম|আপনার নাম|তুমি কে|আপনি কে|পরিচয়|পরিচয়|তোমার কাজ|আপনার কাজ)/i.test(message)) {
    return makeResult('আমি সেবা বন্ধু (চারু)-এর AI সহকারী। বাংলাদেশের স্থানীয় কর্মী, মিস্ত্রি ও সেবা প্রতিষ্ঠানের তথ্য খুঁজে দিতে, সেবার ধরন ও এলাকা বুঝতে, বুকিং প্রক্রিয়া ব্যাখ্যা করতে এবং প্রয়োজন হলে কাস্টমার কেয়ারে সহায়তা পৌঁছে দিতে কাজ করি। আপনার অনুমতি ছাড়া আমি বুকিং বা পেমেন্ট সম্পন্ন করি না।');
  }

  if (/(প্রোভাইডার|সার্ভিস প্রোভাইডার|কর্মী|মিস্ত্রি|দোকান).*(যুক্ত|যোগ|নিবন্ধন|রেজিস্টার|অ্যাড)|((যুক্ত|যোগ|নিবন্ধন|রেজিস্টার).*(প্রোভাইডার|কর্মী|মিস্ত্রি|দোকান))/i.test(message)) {
    return makeResult('সেবা প্রদানকারী হিসেবে যুক্ত হতে নিবন্ধন ফর্মে Provider বা Shop Owner নির্বাচন করে মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন। এরপর প্রোফাইলে নাম, সেবার ক্যাটাগরি, কাজের ধরন, এলাকা, ঠিকানা ও যোগাযোগের তথ্য দিন। নতুন প্রোফাইল Admin-এর যাচাইয়ের জন্য যাবে। OTP প্রয়োজন নেই।');
  }

  const categories = db.categories.filter((c) => c.status === 'active');
  const matchedCategories = detectCategory(message, categories);
  const categoryIds = matchedCategories.map((c) => c.id);
  const location = detectLocation(message, db.locations);
  const mode = detectMode(message);
  const bangla = /[\u0980-\u09FF]/.test(message);

  if (!categoryIds.length) {
    const reply = bangla ? 'আপনি কোন সেবাটি খুঁজছেন—যেমন ইলেকট্রিশিয়ান, প্লাম্বার, এসি মেকানিক, নাকি অন্য কিছু?' : 'Which service do you need—for example an electrician, plumber, or AC technician?';
    return makeResult(reply, { clarifyingQuestions: [reply] });
  }
  if (!location) {
    const reply = bangla ? 'কোন এলাকা, থানা বা উপজেলায় সেবাটি প্রয়োজন? এলাকাটির নাম লিখুন। বাসায় এসে সেবা চান, নাকি দোকানে গিয়ে নেবেন?' : 'Which area or police station do you need service in? Do you prefer home service or visiting a shop?';
    return makeResult(reply, { matchedCategoryIds: categoryIds, clarifyingQuestions: [reply], detectedServiceMode: mode });
  }

  const providers = db.providers.filter((p) => p.verificationStatus === 'verified'
    && p.categoryIds.some((id) => categoryIds.includes(id))
    && matchesServiceLocationFilter(p.serviceMode, mode)
    && isProviderInLocationScope(p, location));
  if (!providers.length) {
    return makeResult(location.nameBn + ' এলাকায় আপনার চাহিদার সঙ্গে মিলে এমন যাচাইকৃত প্রোভাইডার পাওয়া যায়নি। অন্য এলাকা বা সেবার ধরন দিয়ে খুঁজুন, অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।', {
      matchedCategoryIds: categoryIds, matchedLocationLabel: location.nameBn, escalateToSupport: true, detectedServiceMode: mode,
    });
  }

  const verifiedRecords = providers.slice(0, 5).map((p) => ({
    name: p.displayName, address: p.addressBn, baseRateBDT: p.baseRate,
    rating: p.reviewCount > 0 ? p.ratingAvg : 'নতুন প্রোভাইডার', reviewCount: p.reviewCount, serviceMode: p.serviceMode,
  }));
  let reply = location.nameBn + ' এলাকায় ' + providers.length + 'টি যাচাইকৃত প্রোভাইডার পাওয়া গেছে। নিচের তালিকা থেকে প্রোফাইল দেখে কোটেশন যাচাই করে বুকিং অনুরোধ পাঠাতে পারেন।';
  const ai = getAiClient();
  if (ai && db.systemConfig.aiTokensUsedToday < db.systemConfig.aiDailyBudgetTokens) {
    const generated = await generateGroundedReply(ai, 'গ্রাহকের প্রশ্ন: ' + message + '\nযাচাইকৃত ডাটাবেস তথ্য: ' + JSON.stringify(verifiedRecords) + '\nশুধু এই তথ্যের ভিত্তিতে বাংলায় উত্তর দাও। বুকিং নিশ্চিত করতে গ্রাহককে কোটেশন যাচাই করতে বলো।');
    if (generated) {
      reply = generated;
      db.systemConfig.aiTokensUsedToday += 350;
      persistDb();
    }
  }

  return makeResult(reply, {
    matchedProviders: providers.slice(0, 6), matchedCategoryIds: categoryIds,
    matchedLocationLabel: location.nameBn, detectedServiceMode: mode,
  });
}
