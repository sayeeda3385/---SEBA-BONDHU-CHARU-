import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPhonebookContact,
  parseContactSnippet,
  parseVCardContacts,
} from './phonebook';

test('extractPhonebookContact normalizes +880, spaces, dashes, and Bengali numerals', () => {
  const c1 = extractPhonebookContact(['মোঃ কামাল ইলেকট্রিক'], ['+880 1711-223344']);
  assert.equal(c1.name, 'মোঃ কামাল ইলেকট্রিক');
  assert.equal(c1.localPhone, '01711223344');
  assert.equal(c1.phone, '+8801711223344');
  assert.equal(c1.validBdPhone, true);

  const c2 = extractPhonebookContact('চারু সার্ভিস', ['০১৮১২-৩৪৫৬৭৮']);
  assert.equal(c2.localPhone, '01812345678');
  assert.equal(c2.validBdPhone, true);
});

test('parseVCardContacts parses Android/iOS vCard entries accurately', () => {
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:করিম এসি সার্ভিস',
    'TEL;TYPE=CELL:+8801911-223344',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:2.1',
    'N:Mistry;Rahim;;;',
    'TEL;CELL:01755 667788',
    'END:VCARD',
  ].join('\r\n');

  const parsed = parseVCardContacts(vcf);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'করিম এসি সার্ভিস');
  assert.equal(parsed[0].localPhone, '01911223344');
  assert.equal(parsed[1].name, 'Rahim Mistry');
  assert.equal(parsed[1].localPhone, '01755667788');
});

test('parseContactSnippet extracts name and BD phone from copied contact text', () => {
  const res = parseContactSnippet('সাগর প্রিন্টিং ও ফটোকপি : +880 1612-334455');
  assert.equal(res.name, 'সাগর প্রিন্টিং ও ফটোকপি');
  assert.equal(res.localPhone, '01612334455');
  assert.equal(res.validBdPhone, true);
});
