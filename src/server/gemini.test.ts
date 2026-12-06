import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeneralFallback,
  buildPublicPlatformContext,
  buildLocalReply,
  classifyAssistantIntent,
  inferIntent,
} from './gemini';
import { SEED_LOCATIONS } from './seedData';
import { getDb } from './store';
import type { ProviderProfile } from '../lib/types';

function testDb() {
  return {
    ...getDb(),
    categories: [{ id: 'cat-electrical', slug: 'electrical', nameBn: 'ইলেকট্রিক', nameEn: 'Electrical', status: 'active' }],
    locations: SEED_LOCATIONS,
  } as ReturnType<typeof getDb>;
}

test('assistant carries a service into a concise location/home follow-up', () => {
  const intent = inferIntent('আর বাসায়?', testDb(), 'আমার electrical service দরকার পটিয়া');
  assert.deepEqual(intent.categorySlugs, ['electrical']);
  assert.equal(intent.serviceMode, 'home');
  assert.equal(intent.needsClarification, false);
});

test('ordinary conversation is not classified as provider search', () => {
  assert.equal(classifyAssistantIntent('ধন্যবাদ, আপনি কেমন আছেন?'), 'other');
  const intent = inferIntent('ধন্যবাদ, আপনি কেমন আছেন?', testDb(), 'আমার electrician দরকার');
  assert.deepEqual(intent.categorySlugs, []);
  assert.equal(intent.needsClarification, true);
});

test('CNG driver search without an area searches the broad verified directory', () => {
  const intent = inferIntent('CNG চালক দরকার', testDb());
  assert.equal(intent.locationQuery, '');
  assert.equal(intent.needsClarification, false);
  assert.deepEqual(intent.clarifyingQuestions, []);
});

test('unknown service produces a clarification instead of invented results', () => {
  const intent = inferIntent('আমার কেক ডেলিভারি দরকার পটিয়ায়', testDb());
  assert.equal(intent.categorySlugs.length, 0);
  assert.equal(intent.needsClarification, true);
  assert.match(intent.clarifyingQuestions[0], /কোন ধরনের সেবা/);
});

test('grounded app-help fallback explains uncertainty without claiming an action', () => {
  const reply = buildGeneralFallback('bn');
  assert.match(reply, /নিশ্চিত তথ্য না থাকলে/);
  const noResults = buildLocalReply('electrician', {
    categorySlugs: ['electrical'], locationQuery: '', serviceMode: 'all',
    needsClarification: false, clarifyingQuestions: [], language: 'bn',
  }, [] as ProviderProfile[], null);
  assert.match(noResults, /কোনো যাচাইকৃত প্রোভাইডার পাওয়া যায়নি/);
});

test('public platform context grounds Charu answers in live catalog, verified directory, notices and public creator contact', () => {
  const db = {
    ...testDb(),
    providers: [
      { id: 'verified-1', verificationStatus: 'verified' },
      { id: 'pending-1', verificationStatus: 'pending_review' },
    ],
    notices: [{ id: 'n1', titleBn: 'সতর্কতা', bodyBn: 'পরীক্ষামূলক নোটিশ', isActive: true, pinned: true, updatedAt: '2026-12-07T00:00:00Z', priority: 'important' }],
    systemConfig: { ...getDb().systemConfig, creatorName: 'সেবা বন্ধু ক্রিয়েটর', creatorTitle: 'Creator', creatorPhone: '01XXXXXXXXX' },
  } as ReturnType<typeof getDb>;
  const context = buildPublicPlatformContext(db);
  assert.equal(context.brand, 'সেবা বন্ধু (চারু) / SEBA BONDHU (CHARU)');
  assert.equal(context.providerDirectory.totalProfiles, 2);
  assert.equal(context.providerDirectory.verifiedProfiles, 1);
  assert.equal(context.currentPublicNotices[0].title, 'সতর্কতা');
  assert.equal(context.creatorContact.name, 'সেবা বন্ধু ক্রিয়েটর');
  assert.equal(context.activeCategoryCatalog[0].slug, 'electrical');
});
