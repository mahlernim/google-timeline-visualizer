import { FLOW_STRINGS } from '../flow-i18n.ts';
import { LANGUAGE_NAMES, localeLandingPath, webPrivacyPolicyUrl } from '../language.ts';
import type { LocaleTag } from '../language.ts';

export const SITE_ORIGIN = 'https://ahn-lab.org';
export const SITE_BASE_PATH = '/google-timeline-visualizer/';
export const SITE_URL = `${SITE_ORIGIN}${SITE_BASE_PATH}`;
export const APP_URL = `${SITE_URL}app/`;
export const SOCIAL_CARD_URL = `${SITE_URL}social-card.png`;
export const GITHUB_URL = 'https://github.com/mahlernim/google-timeline-visualizer';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=dev.mahlernim.timelinevisualizer';
export const FEEDBACK_FORM_URL = 'https://forms.gle/SCeSqnpRawktdH2K6';

export type GuideSlug = 'restore-timeline' | 'export-timeline';

export const RESTORE_GUIDE_LOCALES = ['en', 'id', 'ms', 'ko', 'ja'] as const;
export type RestoreGuideLocale = (typeof RESTORE_GUIDE_LOCALES)[number];

export const EXPORT_GUIDE_LOCALES = ['en', 'id', 'ms', 'ko'] as const;
export type ExportGuideLocale = (typeof EXPORT_GUIDE_LOCALES)[number];

export interface GuidePageDescriptor {
  readonly slug: GuideSlug;
  readonly locale: LocaleTag;
  readonly relPath: string;
  readonly canonicalUrl: string;
}

export interface GuideDiagramDescriptor {
  readonly locale: RestoreGuideLocale;
  readonly sourceRelPath: string;
  readonly outputPath: string;
  readonly publicUrl: string;
}

export function guideLocalesForSlug(slug: GuideSlug): readonly LocaleTag[] {
  return slug === 'restore-timeline' ? RESTORE_GUIDE_LOCALES : EXPORT_GUIDE_LOCALES;
}

export function guideRelPath(slug: GuideSlug, locale: LocaleTag): string {
  const prefix = localeLandingPath(locale);
  return `${prefix}guides/${slug}/`;
}

export function guideResolvedLocale(slug: GuideSlug, locale: LocaleTag): LocaleTag {
  const supported = guideLocalesForSlug(slug);
  return supported.includes(locale) ? locale : 'en';
}

export function guidePathForLocale(slug: GuideSlug, locale: LocaleTag): string {
  return `${SITE_BASE_PATH}${guideRelPath(slug, guideResolvedLocale(slug, locale))}`;
}

export function guideUrlForLocale(slug: GuideSlug, locale: LocaleTag): string {
  return `${SITE_URL}${guideRelPath(slug, guideResolvedLocale(slug, locale))}`;
}

export const ALL_GUIDE_PAGES: readonly GuidePageDescriptor[] = [
  ...RESTORE_GUIDE_LOCALES.map((locale) => ({
    slug: 'restore-timeline' as const,
    locale,
    relPath: guideRelPath('restore-timeline', locale),
    canonicalUrl: `${SITE_URL}${guideRelPath('restore-timeline', locale)}`,
  })),
  ...EXPORT_GUIDE_LOCALES.map((locale) => ({
    slug: 'export-timeline' as const,
    locale,
    relPath: guideRelPath('export-timeline', locale),
    canonicalUrl: `${SITE_URL}${guideRelPath('export-timeline', locale)}`,
  })),
];

export const GUIDE_DIAGRAM_FILES: readonly GuideDiagramDescriptor[] = RESTORE_GUIDE_LOCALES.map((locale) => ({
  locale,
  sourceRelPath: `../docs/images/restore-timeline-${locale}.svg`,
  outputPath: `guides/images/restore-timeline-${locale}.svg`,
  publicUrl: `${SITE_BASE_PATH}guides/images/restore-timeline-${locale}.svg`,
}));

interface GuideFaq {
  readonly question: string;
  readonly answer: string;
}

interface GuideUiLabels {
  readonly homeBreadcrumb: string;
  readonly openWebCta: string;
  readonly playStoreCta: string;
  readonly ctaHeading: string;
  readonly ctaBody: string;
  readonly relatedHeading: string;
  readonly siblingGuideLabel: string;
  readonly faqHeading: string;
  readonly languageNavLabel: string;
  readonly officialHelpHeading: string;
  readonly helpAndroidLabel: string;
  readonly helpIosLabel: string;
}

interface RestoreGuideContent {
  readonly title: string;
  readonly description: string;
  readonly ogLocale: string;
  readonly h1: string;
  readonly lead: string;
  readonly note: string;
  readonly diagramAlt: string;
  readonly diagramCaption: string;
  readonly beforeHeading: string;
  readonly beforeItems: readonly string[];
  readonly importHeading: string;
  readonly importSteps: readonly string[];
  readonly importAfter: string;
  readonly exportHeading: string;
  readonly exportAndroid: string;
  readonly exportIos: string;
  readonly exportNote: string;
  readonly lockedHeading: string;
  readonly lockedItems: readonly string[];
  readonly checkedNote: string;
  readonly faq: readonly [GuideFaq, GuideFaq, GuideFaq];
  readonly ui: GuideUiLabels;
}

interface ExportGuideContent {
  readonly title: string;
  readonly description: string;
  readonly ogLocale: string;
  readonly h1: string;
  readonly lead: string;
  readonly androidHeading: string;
  readonly androidSteps: readonly string[];
  readonly oemHeading: string;
  readonly oemNote: string;
  readonly jsonTip: string;
  readonly iosHeading: string;
  readonly iosSteps: readonly string[];
  readonly iosSafariTip: string;
  readonly troubleshootingHeading: string;
  readonly faq: readonly [GuideFaq, GuideFaq, GuideFaq, GuideFaq];
  readonly restoreLinkText: string;
  readonly ui: GuideUiLabels;
}

const RESTORE_GUIDES: Readonly<Record<RestoreGuideLocale, RestoreGuideContent>> = {
  en: {
    title: 'Restore Google Maps Timeline Backup (Missing or Empty History Fix)',
    description: 'Step-by-step guide to restore an encrypted Google Maps Timeline backup after switching phones or reinstalling Maps, then export a fresh Timeline.json file.',
    ogLocale: 'en_US',
    h1: 'Restore Google Maps Timeline',
    lead: 'If older trips disappeared after changing phones, reinstalling Google Maps, or resetting a device, you may be able to import an encrypted Timeline backup into Google Maps.',
    note: 'Restoring a backup and loading a JSON file are separate steps. Timeline Visualizer cannot access your Google account or encrypted backup. Restore the history in Google Maps first, then export a new Timeline.json file.',
    diagramAlt: 'Four-step diagram showing Your Timeline, the cloud icon, a backup device menu, and Import',
    diagramCaption: 'Simplified guide diagram, not a Google Maps screenshot. Labels and layout can vary by app version, device, and language.',
    beforeHeading: 'Before you start',
    beforeItems: [
      'Update Google Maps and sign in with the account used on the previous device.',
      'Timeline backup must have been enabled on the source device. Google requires backup to be enabled separately on each device.',
      'Recent Timeline changes can take several days to appear in a backup.',
      'If no backup was created, this guide cannot recreate deleted Timeline data.',
    ],
    importHeading: 'Import the backup in Google Maps',
    importSteps: [
      'Open Google Maps.',
      'Select your profile picture or account initial, then Your Timeline.',
      'Select the cloud or backup icon in the upper-right corner.',
      'Under Your backups, select the device that contains the older Timeline.',
      'Open More, then select Import.',
      'On the confirmation screen, select Import again.',
    ],
    importAfter: 'Confirm that your older visits are visible in Google Maps before continuing.',
    exportHeading: 'Export a fresh Timeline.json file',
    exportAndroid: 'On Android, open Phone Settings > Location > Location services > Timeline > Export Timeline data. Save the JSON file, then open it in Timeline Visualizer.',
    exportIos: 'On iPhone or iPad, open Google Maps > profile picture > Settings > Location & Privacy (formerly Personal content) > Export Timeline data > Save to Files. You can load the exported JSON directly in the official web app in Safari.',
    exportNote: 'Restoring the Google Maps backup does not automatically send a JSON file to Timeline Visualizer.',
    lockedHeading: 'If the backup is missing or locked',
    lockedItems: [
      'Do not delete a backup while trying to recover it.',
      'If the cloud icon, source device, or Import action is missing, follow Google’s current instructions for your platform.',
      'If Google Maps says encrypted data is locked, use Google’s recovery instructions. They may require access to the device that originally encrypted the backup.',
      'Timeline Visualizer cannot diagnose, unlock, or repair a Google backup.',
    ],
    checkedNote: 'Independent guide checked against Google’s help pages. Timeline Visualizer is not affiliated with or endorsed by Google.',
    faq: [
      {
        question: 'Why did my older Google Maps Timeline trips disappear?',
        answer: 'Google now stores Timeline data on each device rather than in the cloud web view. Switching phones, resetting a device, or reinstalling Google Maps can leave the new installation empty until you import your encrypted backup.',
      },
      {
        question: 'Can Timeline Visualizer access or restore my encrypted Google backup directly?',
        answer: 'No. Timeline Visualizer never signs into your Google account and cannot read or unlock encrypted backups. You must restore inside Google Maps first and then export a new Timeline.json file.',
      },
      {
        question: 'What should I do after importing the backup in Google Maps?',
        answer: 'Check that your older visits appear in Google Maps, then export a fresh Timeline.json file and load it in the Timeline Visualizer web app or Android app.',
      },
    ],
    ui: {
      homeBreadcrumb: 'Timeline Visualizer',
      openWebCta: 'Open free web app',
      playStoreCta: 'Get Android app on Google Play',
      ctaHeading: 'Ready to turn your restored Timeline into a video?',
      ctaBody: 'Free with no watermark. Your Timeline.json stays on your device and is never uploaded.',
      relatedHeading: 'Related guide',
      siblingGuideLabel: 'How to export Timeline.json on Android and iPhone',
      faqHeading: 'Frequently asked questions',
      languageNavLabel: 'Guide language',
      officialHelpHeading: 'Official Google instructions',
      helpAndroidLabel: 'Google Maps Timeline Help for Android',
      helpIosLabel: 'Google Maps Timeline Help for iPhone and iPad',
    },
  },
  id: {
    title: 'Cara Memulihkan Linimasa Google Maps yang Hilang atau Kosong',
    description: 'Panduan lengkap memulihkan cadangan terenkripsi Linimasa Google Maps setelah ganti HP atau instal ulang Maps, lalu ekspor file Timeline.json baru.',
    ogLocale: 'id_ID',
    h1: 'Pulihkan Linimasa Google Maps',
    lead: 'Jika perjalanan lama hilang setelah ganti ponsel, instal ulang Google Maps, atau reset perangkat, Anda mungkin bisa mengimpor cadangan Linimasa terenkripsi ke Google Maps.',
    note: 'Memulihkan cadangan dan memuat file JSON adalah langkah terpisah. Timeline Visualizer tidak dapat mengakses akun Google atau cadangan terenkripsi Anda. Pulihkan riwayat di Google Maps terlebih dahulu, lalu ekspor file Timeline.json baru.',
    diagramAlt: 'Diagram empat langkah yang menampilkan Linimasa Anda, ikon awan, menu perangkat sumber, dan Impor',
    diagramCaption: 'Gambar ini adalah panduan sederhana, bukan tangkapan layar Google Maps. Label dan tata letak dapat berbeda menurut versi aplikasi, perangkat, dan bahasa.',
    beforeHeading: 'Sebelum memulai',
    beforeItems: [
      'Perbarui Google Maps dan login dengan akun yang digunakan di perangkat sebelumnya.',
      'Cadangan Linimasa harus sudah aktif di perangkat sumber. Google mewajibkan cadangan diaktifkan terpisah di setiap perangkat.',
      'Perubahan Linimasa terbaru dapat memerlukan beberapa hari untuk muncul di cadangan.',
      'Jika belum pernah ada cadangan, panduan ini tidak dapat membuat ulang data Linimasa yang terhapus.',
    ],
    importHeading: 'Impor cadangan di Google Maps',
    importSteps: [
      'Buka Google Maps.',
      'Pilih foto profil atau inisial akun, lalu Linimasa Anda.',
      'Pilih ikon awan atau cadangan di pojok kanan atas.',
      'Di bagian Cadangan Anda, pilih perangkat yang berisi Linimasa lama.',
      'Buka Lainnya, lalu pilih Impor.',
      'Pada layar konfirmasi, pilih Impor lagi.',
    ],
    importAfter: 'Pastikan kunjungan lama sudah terlihat di Google Maps sebelum melanjutkan.',
    exportHeading: 'Ekspor file Timeline.json baru',
    exportAndroid: 'Di Android, buka Setelan ponsel > Lokasi > Layanan lokasi > Linimasa > Ekspor data Linimasa. Simpan file JSON, lalu buka di Timeline Visualizer.',
    exportIos: 'Di iPhone atau iPad, buka Google Maps > foto profil > Setelan > Lokasi & Privasi (sebelumnya Konten pribadi) > Ekspor data Linimasa > Simpan ke File. Anda bisa langsung memuat file JSON di aplikasi web resmi melalui Safari.',
    exportNote: 'Memulihkan cadangan Google Maps tidak secara otomatis mengirim file JSON ke Timeline Visualizer.',
    lockedHeading: 'Jika cadangan tidak ditemukan atau terkunci',
    lockedItems: [
      'Jangan hapus cadangan saat sedang mencoba memulihkannya.',
      'Jika ikon awan, perangkat sumber, atau tombol Impor tidak muncul, ikuti petunjuk Google terbaru untuk platform Anda.',
      'Jika Google Maps menyatakan data terenkripsi terkunci, gunakan petunjuk pemulihan Google. Anda mungkin perlu akses ke perangkat yang awalnya mengenkripsi cadangan.',
      'Timeline Visualizer tidak dapat mendiagnosis, membuka kunci, atau memperbaiki cadangan Google.',
    ],
    checkedNote: 'Panduan independen ini disusun berdasarkan halaman bantuan Google. Timeline Visualizer tidak berafiliasi dengan atau didukung oleh Google.',
    faq: [
      {
        question: 'Kenapa riwayat perjalanan lama di Linimasa Google Maps hilang?',
        answer: 'Google sekarang menyimpan data Linimasa di masing-masing perangkat, bukan di web cloud. Setelah ganti HP, reset perangkat, atau instal ulang Google Maps, data terlihat kosong sampai Anda mengimpor cadangan terenkripsi.',
      },
      {
        question: 'Apakah Timeline Visualizer bisa memulihkan cadangan Google saya secara langsung?',
        answer: 'Tidak. Timeline Visualizer tidak meminta login Google dan tidak dapat membaca atau membuka cadangan terenkripsi. Pulihkan dulu di Google Maps, lalu ekspor file Timeline.json baru.',
      },
      {
        question: 'Apa langkah setelah cadangan berhasil diimpor di Google Maps?',
        answer: 'Pastikan perjalanan lama sudah muncul di Google Maps, kemudian ekspor file Timeline.json terbaru dan buka di aplikasi web atau aplikasi Android Timeline Visualizer Asli.',
      },
    ],
    ui: {
      homeBreadcrumb: 'Timeline Visualizer Asli',
      openWebCta: 'Buka aplikasi web gratis',
      playStoreCta: 'Unduh di Google Play',
      ctaHeading: 'Siap mengubah Linimasa yang pulih jadi video?',
      ctaBody: 'Gratis tanpa watermark. File Timeline.json tetap di perangkat Anda dan tidak pernah diunggah.',
      relatedHeading: 'Panduan terkait',
      siblingGuideLabel: 'Cara ekspor Timeline.json di Android dan iPhone',
      faqHeading: 'Pertanyaan yang sering diajukan',
      languageNavLabel: 'Bahasa panduan',
      officialHelpHeading: 'Panduan resmi Google',
      helpAndroidLabel: 'Bantuan Linimasa Google Maps untuk Android',
      helpIosLabel: 'Bantuan Linimasa Google Maps untuk iPhone dan iPad',
    },
  },
  ms: {
    title: 'Cara Memulihkan Garis Masa Google Maps yang Hilang atau Kosong',
    description: 'Panduan langkah demi langkah untuk memulihkan sandaran tersulit Garis Masa Google Maps selepas tukar telefon, kemudian eksport fail Timeline.json baharu.',
    ogLocale: 'ms_MY',
    h1: 'Pulihkan Garis Masa Google Maps',
    lead: 'Jika perjalanan lama tiada selepas menukar telefon, memasang semula Google Maps atau menetapkan semula peranti, anda mungkin boleh mengimport sandaran Garis Masa yang disulitkan ke dalam Google Maps.',
    note: 'Memulihkan sandaran dan memuatkan fail JSON ialah dua langkah berasingan. Timeline Visualizer tidak dapat mengakses akaun Google atau sandaran yang disulitkan anda. Pulihkan sejarah dalam Google Maps terlebih dahulu, kemudian eksport fail Timeline.json baharu.',
    diagramAlt: 'Rajah empat langkah yang memaparkan Garis Masa Anda, ikon awan, menu peranti sumber dan Import',
    diagramCaption: 'Imej ini ialah panduan ringkas, bukan tangkapan skrin Google Maps. Label dan reka letak mungkin berbeza mengikut versi aplikasi, peranti dan bahasa.',
    beforeHeading: 'Sebelum anda bermula',
    beforeItems: [
      'Kemas kini Google Maps dan log masuk dengan akaun yang digunakan pada peranti terdahulu.',
      'Sandaran Garis Masa mestilah telah diaktifkan pada peranti sumber. Google menghendaki sandaran diaktifkan secara berasingan pada setiap peranti.',
      'Perubahan Garis Masa terkini mungkin mengambil masa beberapa hari untuk muncul dalam sandaran.',
      'Jika tiada sandaran dibuat, panduan ini tidak dapat mencipta semula data Garis Masa yang telah dipadamkan.',
    ],
    importHeading: 'Import sandaran dalam Google Maps',
    importSteps: [
      'Buka Google Maps.',
      'Pilih gambar profil atau huruf awal akaun anda, kemudian Garis Masa Anda.',
      'Pilih ikon awan atau sandaran di penjuru kanan atas.',
      'Di bawah Sandaran anda, pilih peranti yang mengandungi Garis Masa lama.',
      'Buka Lagi, kemudian pilih Import.',
      'Pada skrin pengesahan, pilih Import sekali lagi.',
    ],
    importAfter: 'Sahkan bahawa lawatan lama anda kelihatan dalam Google Maps sebelum meneruskan.',
    exportHeading: 'Eksport fail Timeline.json baharu',
    exportAndroid: 'Pada Android, buka Tetapan telefon > Lokasi > Perkhidmatan lokasi > Garis Masa > Eksport data Garis Masa. Simpan fail JSON, kemudian buka dalam Timeline Visualizer.',
    exportIos: 'Pada iPhone atau iPad, buka Google Maps > foto profil > Tetapan > Lokasi & Privasi (dahulu Kandungan peribadi) > Eksport data Garis Masa > Simpan ke Fail. Anda boleh memuatkan fail JSON terus dalam aplikasi web rasmi di Safari.',
    exportNote: 'Memulihkan sandaran Google Maps tidak menghantar fail JSON secara automatik ke Timeline Visualizer.',
    lockedHeading: 'Jika sandaran tiada atau dikunci',
    lockedItems: [
      'Jangan padamkan sandaran semasa cuba memulihkannya.',
      'Jika ikon awan, peranti sumber atau tindakan Import tiada, ikuti arahan terkini Google untuk platform anda.',
      'Jika Google Maps menyatakan data yang disulitkan dikunci, gunakan arahan pemulihan Google. Anda mungkin memerlukan akses kepada peranti yang asalnya menyulitkan sandaran tersebut.',
      'Timeline Visualizer tidak dapat mendiagnosis, membuka kunci atau membaiki sandaran Google.',
    ],
    checkedNote: 'Panduan bebas ini disemak terhadap halaman bantuan Google. Timeline Visualizer tidak bersekutu dengan atau disokong oleh Google.',
    faq: [
      {
        question: 'Mengapa perjalanan lama dalam Garis Masa Google Maps hilang?',
        answer: 'Google kini menyimpan data Garis Masa pada peranti anda. Selepas menukar telefon, menetapkan semula peranti atau memasang semula Google Maps, sejarah kelihatan kosong sehingga anda mengimport sandaran tersulit.',
      },
      {
        question: 'Bolehkah Timeline Visualizer memulihkan sandaran Google secara terus?',
        answer: 'Tidak. Timeline Visualizer tidak meminta log masuk Google dan tidak boleh membaca sandaran tersulit. Pulihkan dahulu dalam Google Maps, kemudian eksport fail Timeline.json baharu.',
      },
      {
        question: 'Apakah langkah selepas sandaran berjaya diimport?',
        answer: 'Pastikan lawatan lama kelihatan dalam Google Maps, kemudian eksport fail Timeline.json baharu dan bukanya dalam aplikasi web atau Android Timeline Visualizer Asli.',
      },
    ],
    ui: {
      homeBreadcrumb: 'Timeline Visualizer Asli',
      openWebCta: 'Buka aplikasi web percuma',
      playStoreCta: 'Dapatkan di Google Play',
      ctaHeading: 'Sedia menukar Garis Masa anda kepada video?',
      ctaBody: 'Percuma tanpa watermark. Fail Timeline.json kekal pada peranti anda dan tidak pernah dimuat naik.',
      relatedHeading: 'Panduan berkaitan',
      siblingGuideLabel: 'Cara eksport Timeline.json pada Android dan iPhone',
      faqHeading: 'Soalan lazim',
      languageNavLabel: 'Bahasa panduan',
      officialHelpHeading: 'Arahan rasmi Google',
      helpAndroidLabel: 'Bantuan Garis Masa Google Maps untuk Android',
      helpIosLabel: 'Bantuan Garis Masa Google Maps untuk iPhone dan iPad',
    },
  },
  ko: {
    title: 'Google 지도 타임라인 복원 방법 (기록 사라짐·빈 파일 해결)',
    description: '휴대전화 변경이나 재설치 후 사라진 Google 지도 타임라인 암호화 백업을 복원하고, 새 Timeline.json 파일을 내보내는 단계별 안내입니다.',
    ogLocale: 'ko_KR',
    h1: 'Google 지도 타임라인 복원하기',
    lead: '휴대전화를 바꾸거나 Google 지도를 다시 설치한 뒤 이전 이동 기록이 보이지 않는다면, Google 지도에서 암호화된 타임라인 백업을 가져올 수 있습니다.',
    note: '백업 복원과 JSON 파일 불러오기는 서로 다른 단계입니다. 타임라인 비주얼라이저는 Google 계정이나 암호화된 백업에 접근할 수 없습니다. 먼저 Google 지도에서 이동 기록을 복원한 뒤 새로운 Timeline.json 파일을 내보내세요.',
    diagramAlt: '내 타임라인, 구름 아이콘, 백업 기기 메뉴, 가져오기를 차례로 보여 주는 4단계 도식',
    diagramCaption: '위 이미지는 Google 지도 화면을 그대로 캡처한 것이 아니라 단계를 단순화한 도식입니다. 앱 버전, 기기, 언어에 따라 메뉴 이름과 배치가 다를 수 있습니다.',
    beforeHeading: '시작하기 전에',
    beforeItems: [
      'Google 지도를 최신 버전으로 업데이트하고 이전 기기에서 사용한 계정으로 로그인합니다.',
      '이전 기기에서 타임라인 백업이 켜져 있어야 합니다. 백업은 기기마다 따로 켜야 합니다.',
      '최근 변경된 타임라인이 백업에 반영되기까지 며칠이 걸릴 수 있습니다.',
      '생성된 백업이 없다면 삭제된 타임라인을 이 방법으로 되살릴 수 없습니다.',
    ],
    importHeading: 'Google 지도에서 백업 가져오기',
    importSteps: [
      'Google 지도를 엽니다.',
      '프로필 사진 또는 계정 이니셜을 누르고 내 타임라인을 선택합니다.',
      '오른쪽 위의 구름 또는 백업 아이콘을 누릅니다.',
      '내 백업에서 이전 타임라인이 들어 있는 기기를 선택합니다.',
      '더보기를 열고 가져오기를 선택합니다.',
      '확인 화면에서 가져오기를 다시 누릅니다.',
    ],
    importAfter: '계속하기 전에 Google 지도에서 이전 이동 기록이 표시되는지 확인하세요.',
    exportHeading: '새 Timeline.json 파일 내보내기',
    exportAndroid: 'Android에서는 휴대전화 설정 > 위치 > 위치 서비스 > 타임라인 > 타임라인 데이터 내보내기로 저장한 뒤 Timeline Visualizer에서 선택하세요.',
    exportIos: 'iPhone이나 iPad에서는 Google 지도 > 프로필 사진 > 설정 > 위치 및 개인정보 보호(이전 명칭: 개인 콘텐츠) > 타임라인 데이터 내보내기 > 파일에 저장을 선택하세요. 내보낸 JSON은 Safari 공식 웹 앱에서 바로 사용할 수 있습니다.',
    exportNote: 'Google 지도 백업을 복원해도 JSON 파일이 Timeline Visualizer로 자동 전송되지는 않습니다.',
    lockedHeading: '백업이 보이지 않거나 잠겨 있을 때',
    lockedItems: [
      '복원을 시도하는 동안 기존 백업을 삭제하지 마세요.',
      '구름 아이콘, 이전 기기, 가져오기가 보이지 않으면 아래 Google 공식 안내를 확인하세요.',
      '암호화된 데이터가 잠겼다는 메시지가 나오면 Google의 복구 절차를 따르세요. 백업을 처음 암호화한 기기가 필요할 수 있습니다.',
      'Timeline Visualizer는 Google 백업을 확인하거나 잠금 해제 또는 복구할 수 없습니다.',
    ],
    checkedNote: '이 독립 안내는 Google 도움말을 기준으로 작성되었습니다. Timeline Visualizer는 Google과 제휴하지 않았으며 보증을 받지 않습니다.',
    faq: [
      {
        question: '이전 Google 지도 타임라인 기록이 왜 사라졌나요?',
        answer: 'Google 지도 타임라인이 클라우드 웹 대신 기기 저장 방식으로 바뀐 뒤, 기기 교체·초기화·앱 재설치 직후에는 암호화 백업을 가져오기 전까지 비어 있을 수 있습니다.',
      },
      {
        question: 'Timeline Visualizer가 암호화된 Google 백업을 직접 복원할 수 있나요?',
        answer: '아니요. Timeline Visualizer는 Google 로그인을 요구하지 않으며 암호화 백업에 접근할 수 없습니다. 먼저 Google 지도에서 복원한 뒤 새 Timeline.json 파일을 내보내세요.',
      },
      {
        question: '백업 복원 후에는 어떻게 해야 하나요?',
        answer: 'Google 지도에서 이전 방문 기록이 보이는지 확인한 다음, 새 Timeline.json을 내보내 공식 웹 앱이나 Android 앱에서 불러오면 됩니다.',
      },
    ],
    ui: {
      homeBreadcrumb: 'Timeline Visualizer 공식',
      openWebCta: '무료 웹 앱 열기',
      playStoreCta: 'Google Play에서 Android 앱 받기',
      ctaHeading: '복원한 타임라인으로 여행 영상을 만들어 보세요',
      ctaBody: '무료이며 워터마크가 없습니다. Timeline.json은 기기에만 남고 서버로 업로드되지 않습니다.',
      relatedHeading: '관련 가이드',
      siblingGuideLabel: 'Android·iPhone Timeline.json 내보내기 가이드',
      faqHeading: '자주 묻는 질문',
      languageNavLabel: '가이드 언어',
      officialHelpHeading: 'Google 공식 안내',
      helpAndroidLabel: 'Android용 Google 지도 타임라인 도움말',
      helpIosLabel: 'iPhone 및 iPad용 Google 지도 타임라인 도움말',
    },
  },
  ja: {
    title: 'Google マップ タイムラインを復元する方法（履歴が消えた・空のとき）',
    description: '機種変更や再インストール後に消えた Google マップの暗号化タイムライン バックアップを復元し、新しい Timeline.json を書き出す手順ガイドです。',
    ogLocale: 'ja_JP',
    h1: 'Google マップのタイムラインを復元する',
    lead: '機種変更、Google マップの再インストール、端末の初期化後に以前の移動履歴が表示されない場合は、暗号化されたタイムラインのバックアップを Google マップへインポートできることがあります。',
    note: 'バックアップの復元と JSON ファイルの読み込みは別の操作です。Timeline Visualizer は Google アカウントや暗号化されたバックアップにアクセスできません。最初に Google マップで履歴を復元し、その後に新しい Timeline.json ファイルを書き出してください。',
    diagramAlt: 'タイムライン、雲アイコン、バックアップ元の端末メニュー、インポートを示す4段階の図',
    diagramCaption: 'この画像は Google マップのスクリーンショットではなく、操作を簡略化した図です。アプリのバージョン、端末、言語によって項目名や配置が異なる場合があります。',
    beforeHeading: '始める前に',
    beforeItems: [
      'Google マップを最新版に更新し、以前の端末で使用したアカウントでログインします。',
      '元の端末でタイムラインのバックアップが有効になっている必要があります。バックアップは端末ごとに有効にします。',
      '最近の変更がバックアップへ反映されるまで数日かかる場合があります。',
      'バックアップが作成されていなかった場合、削除されたデータをこの手順で復元することはできません。',
    ],
    importHeading: 'Google マップでバックアップをインポートする',
    importSteps: [
      'Google マップを開きます。',
      'プロフィール写真またはアカウントのイニシャルをタップし、タイムラインを選びます。',
      '右上の雲またはバックアップのアイコンをタップします。',
      'バックアップから、以前のタイムラインが保存されている端末を選びます。',
      'その他を開き、インポートを選びます。',
      '確認画面でもう一度インポートを選びます。',
    ],
    importAfter: '続行する前に、以前の訪問履歴が Google マップに表示されることを確認してください。',
    exportHeading: '新しい Timeline.json を書き出す',
    exportAndroid: 'Android では端末の設定 > 位置情報 > 位置情報サービス > タイムライン > タイムライン データのエクスポートから JSON を保存し、Timeline Visualizer で選択してください。',
    exportIos: 'iPhone または iPad では Google マップ > プロフィール写真 > 設定 > 位置情報とプライバシー（旧: 個人的なコンテンツ） > タイムライン データのエクスポートからファイルに保存し、Safari の公式 Web アプリでそのまま読み込めます。',
    exportNote: 'Google マップのバックアップを復元しても、JSON ファイルが Timeline Visualizer へ自動的に送られることはありません。',
    lockedHeading: 'バックアップが見つからない、またはロックされている場合',
    lockedItems: [
      '復元を試している間は既存のバックアップを削除しないでください。',
      '雲アイコン、元の端末、インポートが表示されない場合は、Google の最新の公式説明を確認してください。',
      '暗号化されたデータがロックされているというメッセージが表示された場合は、Google の復旧手順に従ってください。最初に暗号化した端末が必要な場合があります。',
      'Timeline Visualizer は Google のバックアップを確認、解除、修復できません。',
    ],
    checkedNote: 'この独立した説明は Google のヘルプページを参考に作成しています。Timeline Visualizer は Google と提携しておらず、承認を受けたものではありません。',
    faq: [
      {
        question: '以前の Google マップ タイムライン履歴が表示されないのはなぜですか？',
        answer: 'Google マップのタイムラインが端末保存方式に移行したため、機種変更や再インストールの直後は暗号化バックアップをインポートするまで空に見えることがあります。',
      },
      {
        question: 'Timeline Visualizer が暗号化バックアップを直接復元できますか？',
        answer: 'いいえ。Timeline Visualizer は Google ログインやバックアップへのアクセスを行いません。先に Google マップで復元してから新しい Timeline.json を書き出してください。',
      },
      {
        question: 'バックアップ復元後の手順は？',
        answer: 'Google マップで過去の訪問履歴が表示されることを確認したあと、新しい Timeline.json を書き出して公式 Web アプリまたは Android アプリで読み込んでください。',
      },
    ],
    ui: {
      homeBreadcrumb: 'Timeline Visualizer 公式',
      openWebCta: '無料 Web アプリを開く',
      playStoreCta: 'Google Play で Android アプリを入手',
      ctaHeading: '復元したタイムラインを動画にしませんか？',
      ctaBody: '無料・透かしなし。Timeline.json は端末内にとどまり、サーバーへ送信されません。',
      relatedHeading: '関連ガイド',
      siblingGuideLabel: 'Android・iPhone での Timeline.json 書き出し手順（英語）',
      faqHeading: 'よくある質問',
      languageNavLabel: 'ガイドの言語',
      officialHelpHeading: 'Google 公式ヘルプ',
      helpAndroidLabel: 'Android 用 Google マップ タイムライン ヘルプ',
      helpIosLabel: 'iPhone と iPad 用 Google マップ タイムライン ヘルプ',
    },
  },
};

const EXPORT_GUIDES: Readonly<Record<ExportGuideLocale, ExportGuideContent>> = {
  en: {
    title: 'How to Export Timeline.json from Google Maps (Android & iPhone)',
    description: 'Exact steps to export Google Maps Timeline.json on Android (Samsung, Xiaomi, OPPO, vivo, Pixel) and iPhone/iPad, then make a free travel video with no watermark.',
    ogLocale: 'en_US',
    h1: 'How to export Timeline.json from Google Maps',
    lead: 'Google stores Timeline data on your device, so Timeline Visualizer uses your exported Timeline.json file without requiring Google sign-in or server uploads.',
    androidHeading: 'Export Timeline.json on Android',
    androidSteps: [
      'Open your phone’s Settings app (not Google Maps).',
      'Tap Location, then Location services.',
      'Tap Timeline.',
      'Tap Export Timeline data, then Continue.',
      'Save Timeline.json somewhere easy to find, such as Downloads.',
    ],
    oemHeading: 'Where to find Timeline on different Android brands',
    oemNote: 'Menu labels vary slightly across manufacturers: Samsung Galaxy (Settings > Location > Location services > Timeline), Xiaomi / Redmi / POCO (Settings > Location > Location services > Timeline or Google location history), OPPO / Realme (Settings > Location > Location services > Timeline), vivo (Settings > Location > Location services > Timeline), and Pixel (Settings > Location > Location services > Timeline). If you still cannot find it, search "Timeline" inside your phone Settings search bar.',
    jsonTip: 'Important: choose the exported .json file (usually Timeline.json). Do not upload a .zip archive, screenshot, or unrelated file.',
    iosHeading: 'Export Timeline.json on iPhone and iPad',
    iosSteps: [
      'Open the Google Maps app and tap your profile picture in the upper-right corner.',
      'Open Settings, then Location & Privacy (formerly Personal content).',
      'Scroll to and tap Export Timeline data.',
      'Tap Save to Files, pick a folder you will remember (such as On My iPhone or Downloads), and tap Save.',
    ],
    iosSafariTip: 'Tip for iPhone users: if you opened this link from TikTok, Instagram, or another in-app browser, open Timeline Visualizer directly in Safari so file selection and MP4 saving work reliably.',
    troubleshootingHeading: 'Troubleshooting & FAQ',
    faq: [
      {
        question: 'Why is my exported Timeline.json empty or showing only recent months?',
        answer: 'If you recently changed phones or reinstalled Google Maps, older history may still be in your encrypted backup. Restore it in Google Maps first, then export a new Timeline.json file.',
      },
      {
        question: 'Is my exported Timeline.json file uploaded to any server?',
        answer: 'No. Timeline Visualizer reads the JSON file and renders your MP4 video entirely on your device. Only map tile coordinates for the viewed region are requested from CARTO / OpenStreetMap.',
      },
      {
        question: 'Is creating a video free with no watermark?',
        answer: 'Yes. Both the official Timeline Visualizer web app and Android app are free to use with no watermark and no paywall.',
      },
      {
        question: 'Can I use Timeline.json on iPhone without installing an app?',
        answer: 'Yes. Open the official web app in Safari 16.4 or newer on iPhone or iPad to preview your route and create an MP4 directly in the browser.',
      },
    ],
    restoreLinkText: 'Read the Google Maps Timeline restore guide',
    ui: {
      homeBreadcrumb: 'Timeline Visualizer',
      openWebCta: 'Open free web app',
      playStoreCta: 'Get Android app on Google Play',
      ctaHeading: 'Already have your Timeline.json file?',
      ctaBody: 'Create a free MP4 travel video with no watermark right in your browser.',
      relatedHeading: 'Related guide',
      siblingGuideLabel: 'Restore missing or empty Google Maps Timeline backup',
      faqHeading: 'Frequently asked questions',
      languageNavLabel: 'Guide language',
      officialHelpHeading: 'Official Google instructions',
      helpAndroidLabel: 'Google Maps Timeline Help for Android',
      helpIosLabel: 'Google Maps Timeline Help for iPhone and iPad',
    },
  },
  id: {
    title: 'Cara Ekspor Timeline.json dari Google Maps (Android & iPhone)',
    description: 'Panduan lengkap ekspor file Timeline.json Linimasa Google Maps di Android (Samsung, Xiaomi, OPPO, vivo) dan iPhone untuk membuat video gratis tanpa watermark.',
    ogLocale: 'id_ID',
    h1: 'Cara ekspor Timeline.json dari Google Maps',
    lead: 'Google menyimpan data Linimasa langsung di perangkat Anda, sehingga Timeline Visualizer memakai file Timeline.json hasil ekspor tanpa login Google dan tanpa unggah ke server.',
    androidHeading: 'Ekspor Timeline.json di Android',
    androidSteps: [
      'Buka aplikasi Setelan ponsel Anda (bukan di Google Maps).',
      'Ketuk Lokasi, lalu Layanan lokasi.',
      'Ketuk Linimasa.',
      'Ketuk Ekspor data Linimasa, lalu Lanjutkan.',
      'Simpan file Timeline.json di folder yang mudah ditemukan seperti Unduhan (Downloads).',
    ],
    oemHeading: 'Perbedaan menu pada merek HP Android',
    oemNote: 'Nama menu dapat sedikit berbeda pada Samsung Galaxy, Xiaomi / Redmi / POCO, OPPO / Realme, vivo, dan Pixel. Jika tidak langsung terlihat, ketik "Linimasa" atau "Timeline" di kolom pencarian Setelan ponsel.',
    jsonTip: 'Penting: pilih file .json hasil ekspor (biasanya bernama Timeline.json). Jangan memilih file .zip, tangkapan layar, atau file lain.',
    iosHeading: 'Ekspor Timeline.json di iPhone dan iPad',
    iosSteps: [
      'Buka aplikasi Google Maps, lalu ketuk foto profil Anda di kanan atas.',
      'Buka Setelan, lalu Lokasi & Privasi (sebelumnya Konten pribadi).',
      'Cari dan ketuk Ekspor data Linimasa.',
      'Pilih Simpan ke File, tentukan folder (misalnya Di iPhone Saya atau Unduhan), lalu ketuk Simpan.',
    ],
    iosSafariTip: 'Tips pengguna iPhone: jika membuka tautan ini dari TikTok atau Instagram, salin tautan lalu buka langsung di Safari agar pemilihan file dan penyimpanan MP4 berjalan lancar.',
    troubleshootingHeading: 'Solusi masalah & FAQ',
    faq: [
      {
        question: 'Kenapa file Timeline.json kosong atau hanya berisi beberapa bulan terakhir?',
        answer: 'Jika Anda baru ganti HP atau instal ulang Google Maps, riwayat lama mungkin masih berada di cadangan terenkripsi. Pulihkan cadangan di Google Maps terlebih dahulu, lalu ekspor ulang file Timeline.json.',
      },
      {
        question: 'Apakah file Timeline.json saya diunggah ke server?',
        answer: 'Tidak. Pembacaan JSON dan pembuatan video MP4 dilakukan lokal di perangkat Anda. Hanya koordinat petak peta untuk area yang ditampilkan yang diminta ke CARTO / OpenStreetMap.',
      },
      {
        question: 'Apakah benar gratis dan tanpa watermark?',
        answer: 'Ya. Aplikasi web resmi dan aplikasi Android Timeline Visualizer Asli gratis sepenuhnya tanpa watermark atau biaya tersembunyi.',
      },
      {
        question: 'Apakah bisa digunakan di iPhone tanpa instal aplikasi?',
        answer: 'Bisa. Buka aplikasi web resmi di Safari 16.4 atau lebih baru untuk melihat pratinjau dan membuat video MP4 langsung dari browser.',
      },
    ],
    restoreLinkText: 'Baca panduan memulihkan Linimasa Google Maps',
    ui: {
      homeBreadcrumb: 'Timeline Visualizer Asli',
      openWebCta: 'Buka aplikasi web gratis',
      playStoreCta: 'Unduh di Google Play',
      ctaHeading: 'Sudah punya file Timeline.json?',
      ctaBody: 'Buat video perjalanan MP4 gratis tanpa watermark langsung di browser Anda.',
      relatedHeading: 'Panduan terkait',
      siblingGuideLabel: 'Pulihkan Linimasa Google Maps yang hilang atau kosong',
      faqHeading: 'Pertanyaan yang sering diajukan',
      languageNavLabel: 'Bahasa panduan',
      officialHelpHeading: 'Panduan resmi Google',
      helpAndroidLabel: 'Bantuan Linimasa Google Maps untuk Android',
      helpIosLabel: 'Bantuan Linimasa Google Maps untuk iPhone dan iPad',
    },
  },
  ms: {
    title: 'Cara Eksport Timeline.json daripada Google Maps (Android & iPhone)',
    description: 'Langkah tepat untuk mengeksport fail Timeline.json Garis Masa Google Maps pada Android (Samsung, Xiaomi, OPPO, vivo) dan iPhone untuk video percuma tanpa watermark.',
    ogLocale: 'ms_MY',
    h1: 'Cara eksport Timeline.json daripada Google Maps',
    lead: 'Google menyimpan data Garis Masa terus pada peranti anda, jadi Timeline Visualizer menggunakan fail Timeline.json yang dieksport tanpa log masuk Google atau muat naik pelayan.',
    androidHeading: 'Eksport Timeline.json pada Android',
    androidSteps: [
      'Buka aplikasi Tetapan telefon anda (bukan dalam Google Maps).',
      'Ketik Lokasi, kemudian Perkhidmatan lokasi.',
      'Ketik Garis Masa.',
      'Ketik Eksport data Garis Masa, kemudian Teruskan.',
      'Simpan fail Timeline.json di folder yang mudah dicari seperti Muat Turun (Downloads).',
    ],
    oemHeading: 'Perbezaan menu mengikut jenama telefon Android',
    oemNote: 'Label menu mungkin sedikit berbeza pada Samsung Galaxy, Xiaomi / Redmi / POCO, OPPO / Realme, vivo, dan Pixel. Jika tidak kelihatan terus, cari "Garis Masa" atau "Timeline" dalam bar carian Tetapan telefon.',
    jsonTip: 'Penting: pilih fail .json yang dieksport (biasanya Timeline.json). Jangan pilih fail .zip, tangkapan skrin, atau fail lain.',
    iosHeading: 'Eksport Timeline.json pada iPhone dan iPad',
    iosSteps: [
      'Buka aplikasi Google Maps, kemudian ketik foto profil anda di penjuru kanan atas.',
      'Buka Tetapan, kemudian Lokasi & Privasi (dahulu Kandungan peribadi).',
      'Tatal dan ketik Eksport data Garis Masa.',
      'Pilih Simpan ke Fail, pilih folder yang mudah diingati, kemudian ketik Simpan.',
    ],
    iosSafariTip: 'Tip pengguna iPhone: jika anda membuka halaman ini dari TikTok atau Instagram, buka terus dalam Safari supaya pemilihan fail dan penyimpanan MP4 berjalan lancar.',
    troubleshootingHeading: 'Penyelesaian masalah & Soalan lazim',
    faq: [
      {
        question: 'Mengapa fail Timeline.json kosong atau hanya ada beberapa bulan terkini?',
        answer: 'Jika anda menukar telefon atau memasang semula Google Maps, sejarah lama mungkin masih tersimpan dalam sandaran tersulit. Pulihkan sandaran dalam Google Maps dahulu, kemudian eksport fail Timeline.json baharu.',
      },
      {
        question: 'Adakah fail Timeline.json saya dimuat naik ke pelayan?',
        answer: 'Tidak. Pembacaan JSON dan pemaparan video MP4 berlaku sepenuhnya pada peranti anda. Hanya koordinat jubin peta bagi kawasan dilihat diminta daripada CARTO / OpenStreetMap.',
      },
      {
        question: 'Adakah ia benar-benar percuma dan tanpa watermark?',
        answer: 'Ya. Aplikasi web rasmi dan aplikasi Android Timeline Visualizer Asli adalah percuma tanpa watermark atau bayaran.',
      },
      {
        question: 'Bolehkah digunakan pada iPhone tanpa memasang aplikasi?',
        answer: 'Boleh. Buka aplikasi web rasmi dalam Safari 16.4 atau lebih baharu untuk pratonton dan mencipta video MP4 terus dalam pelayar.',
      },
    ],
    restoreLinkText: 'Baca panduan memulihkan Garis Masa Google Maps',
    ui: {
      homeBreadcrumb: 'Timeline Visualizer Asli',
      openWebCta: 'Buka aplikasi web percuma',
      playStoreCta: 'Dapatkan di Google Play',
      ctaHeading: 'Sudah ada fail Timeline.json?',
      ctaBody: 'Cipta video perjalanan MP4 percuma tanpa watermark terus dalam pelayar anda.',
      relatedHeading: 'Panduan berkaitan',
      siblingGuideLabel: 'Pulihkan Garis Masa Google Maps yang hilang atau kosong',
      faqHeading: 'Soalan lazim',
      languageNavLabel: 'Bahasa panduan',
      officialHelpHeading: 'Arahan rasmi Google',
      helpAndroidLabel: 'Bantuan Garis Masa Google Maps untuk Android',
      helpIosLabel: 'Bantuan Garis Masa Google Maps untuk iPhone dan iPad',
    },
  },
  ko: {
    title: '구글 지도 타임라인 Timeline.json 내보내기 방법 (Android·iPhone)',
    description: 'Android(삼성·샤오미·OPPO·vivo)와 iPhone/iPad에서 Google 지도 Timeline.json 파일을 내보내 워터마크 없는 무료 여행 영상을 만드는 방법을 정리했습니다.',
    ogLocale: 'ko_KR',
    h1: 'Google 지도 타임라인 Timeline.json 내보내기',
    lead: 'Google이 타임라인을 기기 저장 방식으로 운영하므로, Timeline Visualizer는 Google 로그인이나 서버 업로드 없이 내보낸 Timeline.json 파일만으로 영상을 만듭니다.',
    androidHeading: 'Android에서 Timeline.json 내보내기',
    androidSteps: [
      'Google 지도 앱이 아닌 휴대전화 설정 앱을 엽니다.',
      '위치 > 위치 서비스를 선택합니다.',
      '타임라인을 선택합니다.',
      '타임라인 데이터 내보내기 > 계속을 누릅니다.',
      '다운로드처럼 찾기 쉬운 폴더에 Timeline.json 파일을 저장합니다.',
    ],
    oemHeading: '제조사별 Android 메뉴 안내',
    oemNote: '삼성 갤럭시, 샤오미/Redmi/POCO, OPPO/Realme, vivo, Pixel 등 제조사와 버전에 따라 메뉴 이름이 조금 다를 수 있습니다. 바로 보이지 않으면 설정 상단 검색창에서 "타임라인" 또는 "Timeline"을 검색해 보세요.',
    jsonTip: '중요: 반드시 내보낸 .json 파일(보통 Timeline.json)을 선택하세요. .zip 압축 파일, 스크린샷, 다른 파일을 선택하면 읽을 수 없습니다.',
    iosHeading: 'iPhone·iPad에서 Timeline.json 내보내기',
    iosSteps: [
      'Google 지도 앱을 열고 오른쪽 위의 프로필 사진을 누릅니다.',
      '설정 > 위치 및 개인정보 보호(이전 명칭: 개인 콘텐츠)를 엽니다.',
      '아래로 내려 타임라인 데이터 내보내기를 누릅니다.',
      '파일에 저장을 선택하고 기억하기 쉬운 폴더를 고른 뒤 저장을 누릅니다.',
    ],
    iosSafariTip: 'iPhone 팁: 인스타그램·틱톡 같은 인앱 브라우저에서 열었다면 Safari로 직접 여세요. 파일 선택과 MP4 저장이 훨씬 안정적입니다.',
    troubleshootingHeading: '문제 해결 및 자주 묻는 질문',
    faq: [
      {
        question: '내보낸 Timeline.json이 비어 있거나 최근 기록만 보이는 이유는?',
        answer: '최근에 휴대전화를 바꿨거나 Google 지도를 재설치했다면 이전 기록이 암호화 백업에만 남아 있을 수 있습니다. 먼저 Google 지도에서 백업을 복원한 뒤 새 Timeline.json을 내보내세요.',
      },
      {
        question: '내보낸 Timeline.json 파일이 서버로 업로드되나요?',
        answer: '아니요. JSON 분석과 MP4 렌더링은 모두 기기 내부에서만 처리됩니다. 지도 타일 표시를 위한 구역 좌표만 CARTO / OpenStreetMap에 요청됩니다.',
      },
      {
        question: '정말 무료이며 워터마크가 없나요?',
        answer: '네. 공식 Timeline Visualizer 웹 앱과 Android 앱 모두 무료이며 워터마크나 유료 결제가 없습니다.',
      },
      {
        question: 'iPhone에서 앱 설치 없이 사용할 수 있나요?',
        answer: '네. Safari 16.4 이상이 설치된 iPhone이나 iPad에서 공식 웹 앱을 열면 브라우저 안에서 바로 미리보기와 MP4 생성이 가능합니다.',
      },
    ],
    restoreLinkText: 'Google 지도 타임라인 복원 가이드 보기',
    ui: {
      homeBreadcrumb: 'Timeline Visualizer 공식',
      openWebCta: '무료 웹 앱 열기',
      playStoreCta: 'Google Play에서 Android 앱 받기',
      ctaHeading: 'Timeline.json 파일을 준비하셨나요?',
      ctaBody: '워터마크 없는 무료 여행 동선 MP4 영상을 브라우저에서 바로 만들어 보세요.',
      relatedHeading: '관련 가이드',
      siblingGuideLabel: '사라진 Google 지도 타임라인 백업 복원하기',
      faqHeading: '자주 묻는 질문',
      languageNavLabel: '가이드 언어',
      officialHelpHeading: 'Google 공식 안내',
      helpAndroidLabel: 'Android용 Google 지도 타임라인 도움말',
      helpIosLabel: 'iPhone 및 iPad용 Google 지도 타임라인 도움말',
    },
  },
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeXml(text: string): string {
  return escapeHtml(text).replaceAll("'", '&apos;');
}

function googleHelpUrl(platform: 'Android' | 'iOS', locale: LocaleTag): string {
  return `https://support.google.com/maps/answer/6258979?hl=${encodeURIComponent(locale)}&co=GENIE.Platform%3D${platform}`;
}

const GA4_SNIPPET = `  <script>
    (function () {
      if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return;
      function cleanUrl(value) {
        if (!value) return "";
        try {
          var url = new URL(value, location.origin);
          return url.origin + url.pathname;
        } catch (error) {
          return "";
        }
      }
      window.dataLayer = window.dataLayer || [];
      function gtag() { window.dataLayer.push(arguments); }
      window.gtag = gtag;
      gtag("js", new Date());
      gtag("config", "G-TWMTXZ388P", {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_domain: location.hostname,
        cookie_prefix: "tlv",
        cookie_flags: "SameSite=Lax;Secure",
        page_location: cleanUrl(location.href),
        page_referrer: cleanUrl(document.referrer)
      });
      var script = document.createElement("script");
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtag/js?id=G-TWMTXZ388P";
      document.head.appendChild(script);
    })();
  </script>`;

const GUIDE_STYLE = `    :root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#24191d;background:#fff7fa;font-synthesis:none;line-height:1.65}
    *{box-sizing:border-box}body{margin:0}a{color:#8c003b;text-underline-offset:3px}
    .page{max-width:820px;margin:auto;padding:24px 22px 48px}
    .guide-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px 20px;margin-bottom:28px}
    .brand{font-size:15px;font-weight:750;letter-spacing:-.2px;text-decoration:none;color:#24191d;display:inline-flex;align-items:center;gap:8px}
    .brand img{width:26px;height:26px}
    .lang-nav{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px}
    .lang-nav a{color:#69575e;text-decoration:none}
    .lang-nav a[aria-current="page"]{color:#24191d;font-weight:700;text-decoration:underline}
    .breadcrumbs{display:flex;flex-wrap:wrap;gap:6px;font-size:13px;color:#806b74;margin-bottom:14px}
    .breadcrumbs a{color:#69575e}
    h1{font-size:clamp(28px,4vw,40px);line-height:1.15;letter-spacing:-1px;margin:0 0 14px;font-weight:760}
    h2{font-size:21px;line-height:1.3;margin:30px 0 12px;font-weight:720;letter-spacing:-.3px}
    p{margin:0 0 12px;color:#46353c}
    .lead{font-size:16.5px;color:#5a474f}
    .callout{margin:16px 0;padding:14px 16px;border:1px solid #ebd4de;border-radius:14px;background:#fff}
    .callout p:last-child{margin-bottom:0}
    .diagram{margin:20px 0;padding:14px;border:1px solid #ecdfe5;border-radius:16px;background:#fff;text-align:center}
    .diagram img{width:100%;height:auto;display:block;border-radius:10px}
    .diagram figcaption{margin-top:10px;font-size:12.5px;color:#806b74;text-align:left}
    ol,ul{margin:0 0 14px;padding-left:22px;color:#46353c}
    li{margin-bottom:8px}
    .faq-list{display:flex;flex-direction:column;gap:10px}
    .faq-item{border:1px solid #ecdfe5;border-radius:12px;background:rgba(255,255,255,.82);padding:12px 16px}
    .faq-item summary{font-size:15px;font-weight:650;color:#24191d;cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px}
    .faq-item summary::-webkit-details-marker{display:none}
    .faq-item summary::after{content:'+';font-size:16px;color:#966779;flex-shrink:0}
    .faq-item[open] summary::after{content:'−'}
    .faq-item p{margin:10px 0 0;font-size:14px;color:#5a474f}
    .cta-box{margin:34px 0 22px;padding:20px 22px;border:1px solid #ebd4de;border-radius:18px;background:#fff}
    .cta-box h2{margin:0 0 8px;font-size:20px}
    .cta-actions{display:flex;flex-wrap:wrap;gap:10px 14px;margin-top:14px}
    .btn-primary,.btn-secondary{display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:11px;font-size:14.5px;font-weight:650;text-decoration:none}
    .btn-primary{background:#e90064;color:#fff}
    .btn-secondary{background:#fff;color:#8c003b;border:1px solid #bd4c7c}
    .related{padding:14px 16px;border:1px solid #ecdfe5;border-radius:12px;background:rgba(255,255,255,.72);font-size:14px}
    .related strong{display:block;margin-bottom:4px;color:#24191d}
    .guide-footer{margin-top:42px;padding-top:18px;border-top:1px solid #ecdfe5;font-size:12.5px;color:#806b74;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 20px}
    .guide-footer p{margin:0;color:#806b74}
    .guide-footer nav{display:flex;flex-wrap:wrap;gap:10px 16px}
    .guide-footer a{color:#69575e}
    .note-small{font-size:12.5px;color:#806b74;margin-top:18px}
    :lang(ko){word-break:keep-all;overflow-wrap:break-word}`;

function renderGuideHreflang(slug: GuideSlug): string {
  const locales = guideLocalesForSlug(slug);
  const lines = locales.map(
    (tag) => `  <link rel="alternate" hreflang="${tag}" href="${SITE_URL}${guideRelPath(slug, tag)}">`,
  );
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${SITE_URL}${guideRelPath(slug, 'en')}">`);
  return lines.join('\n');
}

function renderGuideJsonLd(
  slug: GuideSlug,
  locale: LocaleTag,
  title: string,
  description: string,
  faq: readonly GuideFaq[],
  homeBreadcrumb: string,
  guidesLabel: string,
): string {
  const canonical = `${SITE_URL}${guideRelPath(slug, locale)}`;
  const homeUrl = `${SITE_URL}${localeLandingPath(locale)}`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: title,
        description,
        image: SOCIAL_CARD_URL,
        inLanguage: locale,
        mainEntityOfPage: canonical,
        author: {
          '@type': 'Organization',
          name: 'MahlerLab',
          url: `${SITE_ORIGIN}/`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'MahlerLab',
          url: `${SITE_ORIGIN}/`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: homeBreadcrumb, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: guidesLabel, item: canonical },
        ],
      },
      {
        '@type': 'FAQPage',
        inLanguage: locale,
        mainEntity: faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
  const safeJson = JSON.stringify(graph).replaceAll('</', '<\\/');
  return `  <script type="application/ld+json">${safeJson}</script>`;
}

function renderGuideShell(params: {
  readonly slug: GuideSlug;
  readonly locale: LocaleTag;
  readonly title: string;
  readonly description: string;
  readonly ogLocale: string;
  readonly h1: string;
  readonly ui: GuideUiLabels;
  readonly faq: readonly GuideFaq[];
  readonly siblingSlug: GuideSlug;
  readonly bodyHtml: string;
  readonly faqHtml: string;
}): string {
  const { slug, locale, title, description, ogLocale, h1, ui, faq, siblingSlug, bodyHtml, faqHtml } = params;
  const flow = FLOW_STRINGS[locale];
  const canonical = `${SITE_URL}${guideRelPath(slug, locale)}`;
  const homePath = `${SITE_BASE_PATH}${localeLandingPath(locale)}`;
  const siblingPath = guidePathForLocale(siblingSlug, locale);
  const siblingIsFallback = guideResolvedLocale(siblingSlug, locale) !== locale;
  const siblingHreflang = siblingIsFallback ? ' hreflang="en"' : '';
  const locales = guideLocalesForSlug(slug);
  const langLinks = locales
    .map((tag) => {
      const href = `${SITE_BASE_PATH}${guideRelPath(slug, tag)}`;
      const current = tag === locale ? ' aria-current="page"' : '';
      return `<a href="${href}"${current}>${escapeHtml(LANGUAGE_NAMES[tag])}</a>`;
    })
    .join('');

  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#fff7fa">
  <meta name="description" content="${escapeHtml(description)}">
${GA4_SNIPPET}
  <link rel="canonical" href="${canonical}">
${renderGuideHreflang(slug)}
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="${ogLocale}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${SOCIAL_CARD_URL}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${SOCIAL_CARD_URL}">
${renderGuideJsonLd(slug, locale, title, description, faq, ui.homeBreadcrumb, h1)}
  <link rel="icon" href="${SITE_BASE_PATH}icon.svg" type="image/svg+xml">
  <title>${escapeHtml(title)}</title>
  <style>
${GUIDE_STYLE}
  </style>
</head>
<body>
  <div class="page">
    <header class="guide-header">
      <a class="brand" href="${homePath}"><img src="${SITE_BASE_PATH}icon.svg" alt="" width="26" height="26">Timeline Visualizer</a>
      <nav class="lang-nav" aria-label="${escapeHtml(ui.languageNavLabel)}">${langLinks}</nav>
    </header>
    <main>
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="${homePath}">${escapeHtml(ui.homeBreadcrumb)}</a>
        <span aria-hidden="true">/</span>
        <span>${escapeHtml(h1)}</span>
      </nav>
      <h1>${escapeHtml(h1)}</h1>
${bodyHtml}
      <section aria-labelledby="faq-heading">
        <h2 id="faq-heading">${escapeHtml(ui.faqHeading)}</h2>
        <div class="faq-list">
${faqHtml}
        </div>
      </section>
      <aside class="cta-box" aria-labelledby="cta-heading">
        <h2 id="cta-heading">${escapeHtml(ui.ctaHeading)}</h2>
        <p>${escapeHtml(ui.ctaBody)}</p>
        <div class="cta-actions">
          <a class="btn-primary" href="${SITE_BASE_PATH}app/#lang=${locale}">${escapeHtml(ui.openWebCta)}</a>
          <a class="btn-secondary" href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.playStoreCta)}</a>
        </div>
      </aside>
      <div class="related">
        <strong>${escapeHtml(ui.relatedHeading)}</strong>
        <a href="${siblingPath}"${siblingHreflang}>${escapeHtml(ui.siblingGuideLabel)}</a>
      </div>
      <section aria-labelledby="help-heading">
        <h2 id="help-heading">${escapeHtml(ui.officialHelpHeading)}</h2>
        <ul>
          <li><a href="${googleHelpUrl('Android', locale)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.helpAndroidLabel)}</a></li>
          <li><a href="${googleHelpUrl('iOS', locale)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.helpIosLabel)}</a></li>
        </ul>
      </section>
    </main>
    <footer class="guide-footer">
      <p>${escapeHtml(flow.originalCredit)}</p>
      <nav>
        <a href="${FEEDBACK_FORM_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(flow.feedback)}</a>
        <a href="${webPrivacyPolicyUrl(locale)}">${escapeHtml(flow.privacy)}</a>
        <a href="${GITHUB_URL}">GitHub</a>
      </nav>
    </footer>
  </div>
</body>
</html>
`;
}

export function renderGuideHtml(slug: GuideSlug, locale: LocaleTag): string {
  if (slug === 'restore-timeline') {
    const content = RESTORE_GUIDES[locale as RestoreGuideLocale];
    if (!content) throw new Error(`Unsupported restore guide locale: ${locale}`);
    const diagramUrl = `${SITE_BASE_PATH}guides/images/restore-timeline-${locale}.svg`;
    const bodyHtml = `      <p class="lead">${escapeHtml(content.lead)}</p>
      <div class="callout"><p>${escapeHtml(content.note)}</p></div>
      <figure class="diagram">
        <img src="${diagramUrl}" alt="${escapeHtml(content.diagramAlt)}" width="960" height="300" loading="eager">
        <figcaption>${escapeHtml(content.diagramCaption)}</figcaption>
      </figure>
      <h2>${escapeHtml(content.beforeHeading)}</h2>
      <ul>
${content.beforeItems.map((item) => `        <li>${escapeHtml(item)}</li>`).join('\n')}
      </ul>
      <h2>${escapeHtml(content.importHeading)}</h2>
      <ol>
${content.importSteps.map((step) => `        <li>${escapeHtml(step)}</li>`).join('\n')}
      </ol>
      <p>${escapeHtml(content.importAfter)}</p>
      <h2>${escapeHtml(content.exportHeading)}</h2>
      <p>${escapeHtml(content.exportAndroid)}</p>
      <p>${escapeHtml(content.exportIos)}</p>
      <p>${escapeHtml(content.exportNote)}</p>
      <h2>${escapeHtml(content.lockedHeading)}</h2>
      <ul>
${content.lockedItems.map((item) => `        <li>${escapeHtml(item)}</li>`).join('\n')}
      </ul>
      <p class="note-small">${escapeHtml(content.checkedNote)}</p>`;
    const faqHtml = content.faq
      .map(
        (item) =>
          `          <details class="faq-item"><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
      )
      .join('\n');
    return renderGuideShell({
      slug,
      locale,
      title: content.title,
      description: content.description,
      ogLocale: content.ogLocale,
      h1: content.h1,
      ui: content.ui,
      faq: content.faq,
      siblingSlug: 'export-timeline',
      bodyHtml,
      faqHtml,
    });
  }

  const content = EXPORT_GUIDES[locale as ExportGuideLocale];
  if (!content) throw new Error(`Unsupported export guide locale: ${locale}`);
  const restorePath = guidePathForLocale('restore-timeline', locale);
  const restoreHreflang = guideResolvedLocale('restore-timeline', locale) !== locale ? ' hreflang="en"' : '';
  const bodyHtml = `      <p class="lead">${escapeHtml(content.lead)}</p>
      <h2>${escapeHtml(content.androidHeading)}</h2>
      <ol>
${content.androidSteps.map((step) => `        <li>${escapeHtml(step)}</li>`).join('\n')}
      </ol>
      <div class="callout">
        <p><strong>${escapeHtml(content.oemHeading)}</strong></p>
        <p>${escapeHtml(content.oemNote)}</p>
      </div>
      <p>${escapeHtml(content.jsonTip)}</p>
      <h2>${escapeHtml(content.iosHeading)}</h2>
      <ol>
${content.iosSteps.map((step) => `        <li>${escapeHtml(step)}</li>`).join('\n')}
      </ol>
      <div class="callout"><p>${escapeHtml(content.iosSafariTip)}</p></div>`;
  const faqHtml = content.faq
    .map((item, idx) => {
      const answerHtml = idx === 0
        ? `${escapeHtml(item.answer)} <a href="${restorePath}"${restoreHreflang}>${escapeHtml(content.restoreLinkText)}</a>.`
        : escapeHtml(item.answer);
      return `          <details class="faq-item"><summary>${escapeHtml(item.question)}</summary><p>${answerHtml}</p></details>`;
    })
    .join('\n');
  return renderGuideShell({
    slug,
    locale,
    title: content.title,
    description: content.description,
    ogLocale: content.ogLocale,
    h1: content.h1,
    ui: content.ui,
    faq: content.faq,
    siblingSlug: 'restore-timeline',
    bodyHtml,
    faqHtml,
  });
}

export function renderGuideSitemapEntries(): string {
  const entries: string[] = [];
  for (const slug of ['restore-timeline', 'export-timeline'] as const) {
    const locales = guideLocalesForSlug(slug);
    const alternates = locales.map(
      (tag) => `    <xhtml:link rel="alternate" hreflang="${tag}" href="${escapeXml(`${SITE_URL}${guideRelPath(slug, tag)}`)}"/>`,
    );
    alternates.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${SITE_URL}${guideRelPath(slug, 'en')}`)}"/>`);
    const altBlock = alternates.join('\n');
    for (const locale of locales) {
      entries.push(`  <url>
    <loc>${escapeXml(`${SITE_URL}${guideRelPath(slug, locale)}`)}</loc>
${altBlock}
    <priority>${locale === 'en' ? '0.8' : '0.7'}</priority>
  </url>`);
    }
  }
  return entries.join('\n');
}
