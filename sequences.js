// Real-inspired biological sequence alignment datasets
// Each level preserves exact biological order of bases/residues;
// players only slide blocks and insert/remove gaps behind the scenes.

window.BIO_LEVELS = [
  {
    id: 'tata-box',
    title: 'پروموتر TATA-box',
    subtitle: 'شناسایی توالی تنظیمی مشترک پیش از شروع رونویسی',
    type: 'dna',
    difficulty: 'آسان',
    difficultyStars: 1,
    scienceNote:
      'جعبه TATA یک توالی حفاظتی در پروموتر بسیاری از ژن‌های یوکاریوتی است که پروتئین TBP به آن متصل می‌شود تا رونویسی آغاز شود. در این مرحله با هم‌ترازسازی این ۶ قطعه DNA، این موتیف طلایی را در یک ستون قفل می‌کنید.',
    targetMotif: 'TATAAA',
    extraCols: 5,
    sequences: [
      { id: 'human', label: 'انسان', latin: 'H. sapiens', seq: 'CGTATAAAGCG' },
      { id: 'mouse', label: 'موش', latin: 'M. musculus', seq: 'GGCTATAAAGC' },
      { id: 'chicken', label: 'مرغ', latin: 'G. gallus', seq: 'ACTATAAAAG' },
      { id: 'frog', label: 'قورباغه', latin: 'X. laevis', seq: 'GCTATAAAGGT' },
      { id: 'fish', label: 'گورخرماهی', latin: 'D. rerio', seq: 'TTATAAAGCAC' },
      { id: 'fly', label: 'مگس سرکه', latin: 'D. melanogaster', seq: 'AGTATAAAACC' },
    ],
    // Scrambled initial leading gap offsets so the puzzle starts visibly misaligned
    initialShifts: [4, 0, 3, 1, 0, 5],
  },
  {
    id: 'kozak-motif',
    title: 'توالی آغازین کوزاک',
    subtitle: 'محل نشستن ریبوزوم روی mRNA برای شروع ترجمه پروتئین',
    type: 'rna',
    difficulty: 'آسان',
    difficultyStars: 1,
    scienceNote:
      'در سلول‌های یوکاریوتی، کدون آغازین AUG درون توالی کوزاک (GCCACCaugG) قرار دارد تا ریبوزوم نقطه درست شروع ترجمه را پیدا کند. دقت کنید که در RNA به جای تیمین (T)، یوراسیل (U) داریم.',
    targetMotif: 'ACCAUGG',
    extraCols: 6,
    sequences: [
      { id: 'human', label: 'انسان', latin: 'H. sapiens', seq: 'GCCACCAUGGCG' },
      { id: 'cow', label: 'گاو', latin: 'B. taurus', seq: 'CCACCAUGGCA' },
      { id: 'mouse', label: 'موش', latin: 'M. musculus', seq: 'UAGCCACCAUGG' },
      { id: 'chicken', label: 'مرغ', latin: 'G. gallus', seq: 'GCACCAUGGCU' },
      { id: 'zebrafish', label: 'گورخرماهی', latin: 'D. rerio', seq: 'AGACCAUGGAA' },
      { id: 'yeast', label: 'مخمر', latin: 'S. cerevisiae', seq: 'AAAUCAUGGCU' },
    ],
    initialShifts: [0, 5, 1, 4, 2, 0],
  },
  {
    id: 'crispr-repeat',
    title: 'تکرارهای CRISPR',
    subtitle: 'هم‌ترازسازی توالی‌های دفاعی باکتری در برابر ویروس‌ها',
    type: 'dna',
    difficulty: 'متوسط',
    difficultyStars: 2,
    scienceNote:
      'سیستم ایمنی باکتری‌ها (CRISPR) شامل توالی‌های تکراری تقریباً یکسان است که میان آن‌ها قطعاتی از DNA ویروس‌های قدیمی (spacer) ذخیره می‌شود. هم‌ترازی این تکرارها نشان می‌دهد کدام بازها برای برش توسط Cas9 حیاتی هستند.',
    targetMotif: 'GTTTTAGAGC',
    extraCols: 7,
    sequences: [
      { id: 'spyo', label: 'استرپتوکوکوس', latin: 'S. pyogenes', seq: 'CGTTTTAGAGCTA' },
      { id: 'sthr', label: 'ترموفیلوس', latin: 'S. thermophilus', seq: 'AGGTTTTGTAGCT' },
      { id: 'lmon', label: 'لیستریا', latin: 'L. monocytogenes', seq: 'TTTTAGAGCTATG' },
      { id: 'saur', label: 'استافیلوکوکوس', latin: 'S. aureus', seq: 'TAGTTTTAGAGTT' },
      { id: 'ecoli', label: 'ای‌کولای', latin: 'E. coli', seq: 'GTTTAGAGCGTA' },
      { id: 'nmen', label: 'نایسریا', latin: 'N. meningitidis', seq: 'CCGTTTGAGCTA' },
    ],
    initialShifts: [4, 0, 5, 1, 3, 2],
  },
  {
    id: 'hemoglobin-beta',
    title: 'ژن هموگلوبین بتا',
    subtitle: 'جایگاه جهش معروف کم‌خونی داسی‌شکل (HbS)',
    type: 'dna',
    difficulty: 'متوسط',
    difficultyStars: 2,
    scienceNote:
      'یک جهش تک‌باز در کدون ششم ژن هموگلوبین بتا (تبدیل GAG به GTG) اسید آمینه گلوتامات را به والین تغییر می‌دهد و باعث کم‌خونی داسی‌شکل می‌شود. ردیف «بیمار HbS» را با گونه‌های سالم مقایسه و هم‌تراز کنید!',
    targetMotif: 'CCTGAGGAG',
    extraCols: 7,
    sequences: [
      { id: 'human', label: 'انسان سالم', latin: 'H. sapiens (WT)', seq: 'CTCCTGAGGAGAAG' },
      { id: 'sickle', label: 'انسان (جهش HbS)', latin: 'H. sapiens (HbS)', seq: 'CTCCTGTGGAGAAG' },
      { id: 'chimp', label: 'شامپانزه', latin: 'P. troglodytes', seq: 'ACTCCTGAGGAGA' },
      { id: 'dog', label: 'سگ', latin: 'C. lupus', seq: 'CTCCTGAGGAGAA' },
      { id: 'mouse', label: 'موش', latin: 'M. musculus', seq: 'CTCCTGATGAGA' },
      { id: 'bird', label: 'کبوتر', latin: 'C. livia', seq: 'CCTCCTGAAGAAA' },
    ],
    initialShifts: [0, 5, 2, 4, 1, 3],
  },
  {
    id: 'insulin-protein',
    title: 'پروتئین انسولین (زنجیره B)',
    subtitle: 'هم‌ترازی اسیدهای آمینه بر اساس شباهت شیمیایی',
    type: 'protein',
    difficulty: 'سخت',
    difficultyStars: 3,
    scienceNote:
      'در پروتئین‌ها حتی اگر دو اسید آمینه یکسان نباشند، ممکن است ویژگی شیمیایی مشابهی داشته باشند (مثلاً آب‌گریز، باردار یا قطبی) و همان نقش ساختاری را ایفا کنند. امتیازدهی اینجا بر پایه ماتریس شباهت بیوشیمیایی انجام می‌شود.',
    targetMotif: 'CGSHLVEALYLVC',
    extraCols: 7,
    sequences: [
      { id: 'human', label: 'انسان', latin: 'H. sapiens', seq: 'QHLCGSHLVEALYLVC' },
      { id: 'pig', label: 'خوک', latin: 'S. scrofa', seq: 'HLCGSHLVEALYLVCG' },
      { id: 'mouse', label: 'موش', latin: 'M. musculus', seq: 'QHLCGSHLVEALYLVC' },
      { id: 'chicken', label: 'مرغ', latin: 'G. gallus', seq: 'HLCGSHLVEALYLVCE' },
      { id: 'salmon', label: 'سالمون', latin: 'S. salar', seq: 'QHLCGPHLVDALYLVC' },
      { id: 'hagfish', label: 'مارماهی مخاطی', latin: 'M. glutinosa', seq: 'KLCGKDLVNILALVC' },
    ],
    initialShifts: [0, 4, 2, 5, 1, 3],
  },
  {
    id: 'histone-h4-indel',
    title: 'جستجوی حذف و اضافه (Indel)',
    subtitle: 'مدیریت شکاف‌های تکاملی واقعی در میانه توالی‌ها',
    type: 'dna',
    difficulty: 'چالشی',
    difficultyStars: 3,
    scienceNote:
      'در تکامل واقعی، تنها جهش نقطه‌ای رخ نمی‌دهد؛ بلکه گاهی یک یا چند باز حذف یا اضافه می‌شوند (Indel). در این مرحله برای به حداکثر رساندن امتیاز، باید دقیقاً محل شکاف (Gap) را در میان توالی پیدا کنید.',
    targetMotif: 'GAACTTC',
    extraCols: 8,
    sequences: [
      { id: 'human', label: 'انسان', latin: 'H. sapiens', seq: 'ATGAACTTCGGAC' },
      { id: 'dolphin', label: 'دلفین', latin: 'T. truncatus', seq: 'ATGAACAGGAC' },
      { id: 'bat', label: 'خفاش', latin: 'M. lucifugus', seq: 'ATGACTTCGGAC' },
      { id: 'eagle', label: 'عقاب', latin: 'A. chrysaetos', seq: 'ATGAACTTCGGAT' },
      { id: 'turtle', label: 'لاک‌پشت', latin: 'C. mydas', seq: 'AACTTCGGAAC' },
      { id: 'shark', label: 'کوسه', latin: 'C. carcharias', seq: 'ATGAATTTCGAC' },
    ],
    initialShifts: [1, 5, 0, 3, 6, 2],
  },
];

// Amino acid physicochemical groups for protein coloring and scoring
window.AA_GROUPS = {
  // Hydrophobic
  A: 'hydrophobic', V: 'hydrophobic', I: 'hydrophobic', L: 'hydrophobic',
  M: 'hydrophobic', F: 'hydrophobic', W: 'hydrophobic', P: 'hydrophobic',
  // Polar uncharged
  S: 'polar', T: 'polar', N: 'polar', Q: 'polar', Y: 'polar',
  // Positive charge
  K: 'positive', R: 'positive', H: 'positive',
  // Negative charge
  D: 'negative', E: 'negative',
  // Special
  C: 'special', G: 'special',
};

window.AA_GROUP_LABELS = {
  hydrophobic: 'آب‌گریز',
  polar: 'قطبی',
  positive: 'بار مثبت (+)',
  negative: 'بار منفی (−)',
  special: 'ساختاری (C/G)',
};

window.AA_NAMES_FA = {
  A: 'آلانین (Ala)', R: 'آرژینین (Arg)', N: 'آسپارژین (Asn)', D: 'آسپارتات (Asp)',
  C: 'سیستئین (Cys)', E: 'گلوتامات (Glu)', Q: 'گلوتامین (Gln)', G: 'گلایسین (Gly)',
  H: 'هیستیدین (His)', I: 'ایزولوسین (Ile)', L: 'لوسین (Leu)', K: 'لیزین (Lys)',
  M: 'متیونین (Met)', F: 'فنیل‌آلانین (Phe)', P: 'پرولین (Pro)', S: 'سرین (Ser)',
  T: 'ترئونین (Thr)', W: 'تریپتوفان (Trp)', Y: 'تیروزین (Tyr)', V: 'والین (Val)',
};

window.BASE_INFO = {
  A: { name: 'آدنین (Adenine)', group: 'purine', desc: 'پورین — جفت‌باز با T/U' },
  T: { name: 'تیمین (Thymine)', group: 'pyrimidine', desc: 'پیریمیدین — جفت‌باز با A' },
  U: { name: 'یوراسیل (Uracil)', group: 'pyrimidine', desc: 'پیریمیدین در RNA — جفت‌باز با A' },
  G: { name: 'گوانین (Guanine)', group: 'purine', desc: 'پورین — جفت‌باز با C' },
  C: { name: 'سیتوزین (Cytosine)', group: 'pyrimidine', desc: 'پیریمیدین — جفت‌باز با G' },
};
