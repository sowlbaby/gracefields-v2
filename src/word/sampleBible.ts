import { BibleChapter, BibleVersionId } from './types';

/**
 * Bundled public-domain King James Version (KJV) preview chapters.
 * Kept strictly verbatim — never altered, shortened without marking, or AI-written.
 *
 * BSB (Public Domain) and Biblica Open Asante Twi Contemporary Bible (CC BY-SA 4.0)
 * are wired in the licence table and importer so their official source files can be
 * loaded in full (66 books, 1,189 chapters) without inventing or auto-translating scripture.
 */

const v = (
  bookCode: string,
  chapter: number,
  verse: number,
  text: string,
  opts?: { heading?: string; poetry?: boolean; footnotes?: { marker: string; text: string }[] },
) => ({
  ref: `${bookCode}.${chapter}.${verse}`,
  verse,
  text,
  heading: opts?.heading,
  poetry: opts?.poetry,
  footnotes: opts?.footnotes,
});

export const BUNDLED_CHAPTERS: BibleChapter[] = [
  {
    version: 'KJV',
    chapterId: 'PSA.1',
    bookCode: 'PSA',
    chapter: 1,
    source: 'bundled',
    verses: [
      v('PSA', 1, 1, 'Blessed is the man that walketh not in the counsel of the ungodly, nor standeth in the way of sinners, nor sitteth in the seat of the scornful.', { heading: 'The Way of the Righteous', poetry: true }),
      v('PSA', 1, 2, 'But his delight is in the law of the LORD; and in his law doth he meditate day and night.', { poetry: true }),
      v('PSA', 1, 3, 'And he shall be like a tree planted by the rivers of water, that bringeth forth his fruit in his season; his leaf also shall not wither; and whatsoever he doeth shall prosper.', { poetry: true }),
      v('PSA', 1, 4, 'The ungodly are not so: but are like the chaff which the wind driveth away.', { poetry: true }),
      v('PSA', 1, 5, 'Therefore the ungodly shall not stand in the judgment, nor sinners in the congregation of the righteous.', { poetry: true }),
      v('PSA', 1, 6, 'For the LORD knoweth the way of the righteous: but the way of the ungodly shall perish.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: 'PSA.23',
    bookCode: 'PSA',
    chapter: 23,
    source: 'bundled',
    verses: [
      v('PSA', 23, 1, 'The LORD is my shepherd; I shall not want.', {
        heading: 'The LORD Is My Shepherd',
        poetry: true,
        footnotes: [{ marker: 'a', text: 'A Psalm of David.' }],
      }),
      v('PSA', 23, 2, 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.', { poetry: true }),
      v('PSA', 23, 3, 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.', { poetry: true }),
      v('PSA', 23, 4, 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.', { poetry: true }),
      v('PSA', 23, 5, 'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.', { poetry: true }),
      v('PSA', 23, 6, 'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: 'PSA.100',
    bookCode: 'PSA',
    chapter: 100,
    source: 'bundled',
    verses: [
      v('PSA', 100, 1, 'Make a joyful noise unto the LORD, all ye lands.', {
        heading: 'A Psalm of Praise',
        poetry: true,
        footnotes: [{ marker: 'a', text: 'A Psalm of praise.' }],
      }),
      v('PSA', 100, 2, 'Serve the LORD with gladness: come before his presence with singing.', { poetry: true }),
      v('PSA', 100, 3, 'Know ye that the LORD he is God: it is he that hath made us, and not we ourselves; we are his people, and the sheep of his pasture.', { poetry: true }),
      v('PSA', 100, 4, 'Enter into his gates with thanksgiving, and into his courts with praise: be thankful unto him, and bless his name.', { poetry: true }),
      v('PSA', 100, 5, 'For the LORD is good; his mercy is everlasting; and his truth endureth to all generations.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: 'PSA.117',
    bookCode: 'PSA',
    chapter: 117,
    source: 'bundled',
    verses: [
      v('PSA', 117, 1, 'O praise the LORD, all ye nations: praise him, all ye people.', { heading: 'Praise the LORD, All Nations', poetry: true }),
      v('PSA', 117, 2, 'For his merciful kindness is great toward us: and the truth of the LORD endureth for ever. Praise ye the LORD.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: 'PSA.121',
    bookCode: 'PSA',
    chapter: 121,
    source: 'bundled',
    verses: [
      v('PSA', 121, 1, 'I will lift up mine eyes unto the hills, from whence cometh my help.', {
        heading: 'My Help Comes from the LORD',
        poetry: true,
        footnotes: [{ marker: 'a', text: 'A Song of degrees.' }],
      }),
      v('PSA', 121, 2, 'My help cometh from the LORD, which made heaven and earth.', { poetry: true }),
      v('PSA', 121, 3, 'He will not suffer thy foot to be moved: he that keepeth thee will not slumber.', { poetry: true }),
      v('PSA', 121, 4, 'Behold, he that keepeth Israel shall neither slumber nor sleep.', { poetry: true }),
      v('PSA', 121, 5, 'The LORD is thy keeper: the LORD is thy shade upon thy right hand.', { poetry: true }),
      v('PSA', 121, 6, 'The sun shall not smite thee by day, nor the moon by night.', { poetry: true }),
      v('PSA', 121, 7, 'The LORD shall preserve thee from all evil: he shall preserve thy soul.', { poetry: true }),
      v('PSA', 121, 8, 'The LORD shall preserve thy going out and thy coming in from this time forth, and even for evermore.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: 'PSA.150',
    bookCode: 'PSA',
    chapter: 150,
    source: 'bundled',
    verses: [
      v('PSA', 150, 1, 'Praise ye the LORD. Praise God in his sanctuary: praise him in the firmament of his power.', { heading: 'Let Everything Praise the LORD', poetry: true }),
      v('PSA', 150, 2, 'Praise him for his mighty acts: praise him according to his excellent greatness.', { poetry: true }),
      v('PSA', 150, 3, 'Praise him with the sound of the trumpet: praise him with the psaltery and harp.', { poetry: true }),
      v('PSA', 150, 4, 'Praise him with the timbrel and dance: praise him with stringed instruments and organs.', { poetry: true }),
      v('PSA', 150, 5, 'Praise him upon the loud cymbals: praise him upon the high sounding cymbals.', { poetry: true }),
      v('PSA', 150, 6, 'Let every thing that hath breath praise the LORD. Praise ye the LORD.', { poetry: true }),
    ],
  },
  {
    version: 'KJV',
    chapterId: '1CO.13',
    bookCode: '1CO',
    chapter: 13,
    source: 'bundled',
    verses: [
      v('1CO', 13, 1, 'Though I speak with the tongues of men and of angels, and have not charity, I am become as sounding brass, or a tinkling cymbal.', { heading: 'The Way of Love' }),
      v('1CO', 13, 2, 'And though I have the gift of prophecy, and understand all mysteries, and all knowledge; and though I have all faith, so that I could remove mountains, and have not charity, I am nothing.'),
      v('1CO', 13, 3, 'And though I bestow all my goods to feed the poor, and though I give my body to be burned, and have not charity, it profiteth me nothing.'),
      v('1CO', 13, 4, 'Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,'),
      v('1CO', 13, 5, 'Doth not behave itself unseemly, seeketh not her own, is not easily provoked, thinketh no evil;'),
      v('1CO', 13, 6, 'Rejoiceth not in iniquity, but rejoiceth in the truth;'),
      v('1CO', 13, 7, 'Beareth all things, believeth all things, hopeth all things, endureth all things.'),
      v('1CO', 13, 8, 'Charity never faileth: but whether there be prophecies, they shall fail; whether there be tongues, they shall cease; whether there be knowledge, it shall vanish away.'),
      v('1CO', 13, 9, 'For we know in part, and we prophesy in part.'),
      v('1CO', 13, 10, 'But when that which is perfect is come, then that which is in part shall be done away.'),
      v('1CO', 13, 11, 'When I was a child, I spake as a child, I understood as a child, I thought as a child: but when I became a man, I put away childish things.'),
      v('1CO', 13, 12, 'For now we see through a glass, darkly; but then face to face: now I know in part; but then shall I know even as also I am known.'),
      v('1CO', 13, 13, 'And now abideth faith, hope, charity, these three; but the greatest of these is charity.'),
    ],
  },
];

export function bundledChaptersFor(version: BibleVersionId): BibleChapter[] {
  return BUNDLED_CHAPTERS.filter((c) => c.version === version);
}
