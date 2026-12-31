import { FLOW_STRINGS } from '../flow-i18n.ts';
import { LANGUAGE_NAMES, LOCALES, localeLandingPath, webPrivacyPolicyUrl } from '../language.ts';
import type { LocaleTag } from '../language.ts';
import { SHARE_STRINGS } from '../share-i18n.ts';
import {
  APP_URL,
  FEEDBACK_FORM_URL,
  GITHUB_URL,
  PLAY_STORE_URL,
  SITE_BASE_PATH,
  SITE_ORIGIN,
  SITE_URL,
  guidePathForLocale,
  guideResolvedLocale,
  renderGuideSitemapEntries,
} from './guides.ts';

export {
  APP_URL,
  FEEDBACK_FORM_URL,
  GITHUB_URL,
  PLAY_STORE_URL,
  SITE_BASE_PATH,
  SITE_ORIGIN,
  SITE_URL,
};

export interface SeoStep {
  readonly title: string;
  readonly body: string;
}

export interface SeoFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface LandingSeoContent {
  readonly title: string;
  readonly description: string;
  readonly ogTitle: string;
  readonly ogDescription: string;
  readonly ogLocale: string;
  readonly imageAlt: string;
  readonly howToHeading: string;
  readonly howToSteps: readonly [SeoStep, SeoStep, SeoStep];
  readonly faqHeading: string;
  readonly faq: readonly [SeoFaqItem, SeoFaqItem, SeoFaqItem, SeoFaqItem, SeoFaqItem, SeoFaqItem, SeoFaqItem];
  readonly originalHeading: string;
  readonly originalBody: string;
  readonly exportGuideLabel: string;
  readonly restoreGuideLabel: string;
  readonly githubLabel: string;
  readonly playStoreLabel: string;
}

function restoreGuidePath(locale: LocaleTag): string {
  return guidePathForLocale('restore-timeline', locale);
}

function exportGuidePath(locale: LocaleTag): string {
  return guidePathForLocale('export-timeline', locale);
}

export const LANDING_SEO: Readonly<Record<LocaleTag, LandingSeoContent>> = {
  en: {
    title: 'Timeline Visualizer Original (Official) - Free Google Maps Video',
    description: 'The original, official free Google Maps Timeline visualizer by MahlerLab. Turn large Timeline.json files into a no-watermark MP4 locally with no upload.',
    ogTitle: 'Timeline Visualizer Original (Official) - Free Google Maps Video',
    ogDescription: 'Turn large Google Maps Timeline.json files into a free travel video with no watermark. Runs locally on your device with no account or upload.',
    ogLocale: 'en_US',
    imageAlt: 'The original Timeline Visualizer. Your places, in motion. A map preview based on the public app demo with pink journey trails.',
    howToHeading: 'How to turn Google Maps Timeline into a video',
    howToSteps: [
      {
        title: '1. Export Timeline.json',
        body: 'On Android, open Phone Settings > Location > Location services > Timeline > Export Timeline data. On iPhone, open Google Maps > profile picture > Settings > Location & Privacy (formerly Personal content) > Export Timeline data.',
      },
      {
        title: '2. Choose dates & preview privately',
        body: 'Open the web app, select your exported JSON file, pick a month range or exact dates, and preview your route directly in the browser. Your file never leaves your device.',
      },
      {
        title: '3. Create a free MP4 with no watermark',
        body: 'Export your animated journey video as an MP4 in your chosen aspect ratio and quality. Download or share it immediately with no login, fee, or watermark.',
      },
    ],
    faqHeading: 'Frequently asked questions',
    faq: [
      {
        question: 'Is Timeline Visualizer really free with no watermark?',
        answer: 'Yes. The official Timeline Visualizer web app and Android app by MahlerLab are free to use with no watermark and no paywall for MP4 downloads.',
      },
      {
        question: 'Is my Timeline.json location data uploaded to a server?',
        answer: 'No. Parsing and video rendering run entirely locally on your device. Only map tile coordinates for the viewed region are requested from the map provider (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: 'How do I export Timeline.json on Android and iPhone?',
        answer: 'On Android, go to Phone Settings > Location > Location services > Timeline > Export Timeline data. On iPhone or iPad, open Google Maps, tap your profile picture, then go to Settings > Location & Privacy (formerly Personal content) > Export Timeline data.',
      },
      {
        question: 'Why is my Timeline file empty or missing older trips?',
        answer: 'Google now stores Timeline data on-device. If you switched phones or reinstalled Google Maps, restore your encrypted backup inside Google Maps first, then export a fresh Timeline.json file.',
      },
      {
        question: 'Does it work on iPhone without installing an app?',
        answer: 'Yes. Open this page in Safari 16.4 or newer on iPhone or iPad to preview and create MP4 videos directly in the browser. You can also add it to your Home Screen from the Share menu.',
      },
      {
        question: 'How is the official Timeline Visualizer different from other sites or apps?',
        answer: 'This is the original open-source project by MahlerLab on GitHub and the companion Timeline Visualizer Original app on Google Play. Unlike paid or watermarked lookalike sites, the official web and Android apps stay free with no watermark.',
      },
      {
        question: 'My Timeline.json is over 30 MB or shows a black map in AI tools. Will it work here?',
        answer: 'Yes. Because Timeline Visualizer Original parses your JSON file locally instead of uploading it to an AI chat tool, there is no 30 MB upload cap. On the web, each selected date range supports up to 100,000 locations, so split very long periods into shorter ranges (or use the Android app). Real OpenStreetMap-based map tiles with place labels avoid blank or black screens.',
      },
    ],
    originalHeading: 'Verify you are using the original Timeline Visualizer',
    originalBody: 'Created and maintained as an open-source project by MahlerLab. Official releases are available only on this site, the GitHub repository, and Timeline Visualizer Original on Google Play.',
    exportGuideLabel: 'Timeline.json export guide (Android & iPhone)',
    restoreGuideLabel: 'Restore Google Maps Timeline guide',
    githubLabel: 'Official GitHub repository',
    playStoreLabel: 'Timeline Visualizer Original on Google Play',
  },
  ko: {
    title: '타임라인 비주얼라이저 오리지널 (공식) - 구글 지도 타임라인 무료 영상 만들기',
    description: 'MahlerLab 공식 오리지널 무료 Google 지도 타임라인 비주얼라이저. 워터마크·업로드 없이 대용량 Timeline.json을 기기 안에서 여행 동선 MP4 영상으로 만드세요.',
    ogTitle: '타임라인 비주얼라이저 오리지널 (공식) - 구글 지도 타임라인 무료 영상 만들기',
    ogDescription: '워터마크·업로드 없이 대용량 Timeline.json을 처리하는 무료 여행 동선 영상 제작 도구. 기기 안에서 안전하게 MP4를 만드세요.',
    ogLocale: 'ko_KR',
    imageAlt: '오리지널 Timeline Visualizer. 내가 다녀온 곳을 영상으로. 분홍색 이동 경로가 표시된 지도 미리보기.',
    howToHeading: '구글 지도 타임라인 영상 만들기 3단계',
    howToSteps: [
      {
        title: '1. Timeline.json 내보내기',
        body: 'Android는 휴대전화 설정 > 위치 > 위치 서비스 > 타임라인 > 타임라인 데이터 내보내기로 저장하세요. iPhone은 Google 지도 > 프로필 사진 > 설정 > 위치 및 개인정보 보호(이전 명칭: 개인 콘텐츠) > 타임라인 데이터 내보내기에서 저장합니다.',
      },
      {
        title: '2. 기간 선택 및 기기 내 미리보기',
        body: '웹 앱을 열어 내보낸 JSON 파일을 선택하고 월 범위 또는 정확한 날짜를 지정해 미리 보세요. 파일은 외부 서버로 전송되지 않습니다.',
      },
      {
        title: '3. 워터마크 없는 무료 MP4 생성',
        body: '원하는 화면 비율과 화질로 MP4 영상을 만들어 바로 다운로드하거나 공유하세요. 회원가입, 결제, 워터마크가 없습니다.',
      },
    ],
    faqHeading: '자주 묻는 질문',
    faq: [
      {
        question: '정말 무료이며 워터마크가 없나요?',
        answer: '네. MahlerLab이 만든 공식 Timeline Visualizer 웹 앱과 Android 앱은 모두 무료이며, MP4 저장 시 워터마크나 유료 결제가 없습니다.',
      },
      {
        question: 'Timeline.json 위치 기록이 서버로 업로드되나요?',
        answer: '아니요. 파일 분석과 영상 렌더링은 모두 기기 내부에서만 처리됩니다. 지도 타일 표시를 위해 필요한 지도 구역 좌표만 지도 제공업체(CARTO / Protomaps / OpenStreetMap)에 요청됩니다.',
      },
      {
        question: 'Android와 iPhone에서 Timeline.json은 어떻게 내보내나요?',
        answer: 'Android는 휴대전화 설정 > 위치 > 위치 서비스 > 타임라인 > 타임라인 데이터 내보내기에서 저장할 수 있습니다. iPhone과 iPad는 Google 지도 > 프로필 사진 > 설정 > 위치 및 개인정보 보호(이전 명칭: 개인 콘텐츠) > 타임라인 데이터 내보내기를 사용하세요.',
      },
      {
        question: '파일이 비어 있거나 최근 기록만 보이는 이유는 무엇인가요?',
        answer: 'Google 지도 타임라인이 기기 저장 방식으로 바뀐 이후, 기기를 변경하거나 앱을 재설치하면 이전 기록이 안 보일 수 있습니다. 먼저 Google 지도에서 암호화된 백업을 복원한 뒤 새 JSON 파일을 내보내세요.',
      },
      {
        question: 'iPhone에서 앱 설치 없이 사용할 수 있나요?',
        answer: '네. Safari 16.4 이상이 설치된 iPhone이나 iPad에서 이 페이지를 열면 별도 앱 없이 바로 미리보기와 MP4 생성이 가능합니다. 공유 메뉴에서 홈 화면에 추가해 둘 수도 있습니다.',
      },
      {
        question: '다른 유사 사이트·앱과 공식 오리지널의 차이는 무엇인가요?',
        answer: '이 사이트는 GitHub의 오픈소스 원작 프로젝트(MahlerLab)와 Google Play의 타임라인 비주얼라이저 오리지널에 연결된 공식 웹 앱입니다. 유료 다운로드나 워터마크가 붙는 유사 사이트와 달리 무료·무워터마크로 운영됩니다.',
      },
      {
        question: 'Timeline.json이 30MB를 넘거나 AI 툴에서 지도가 검게 나오는데 여기서 되나요?',
        answer: '네. Timeline Visualizer Original은 파일을 AI 챗봇 서버에 올리지 않고 기기 안에서 직접 스트리밍으로 읽으므로 30MB 업로드 제한이 없습니다. 다만 웹에서는 한 번에 선택한 기간의 위치가 10만 개를 넘으면 오류가 나므로, 기간이 아주 길면 나눠서 선택하거나 Android 앱을 이용하세요. 또한 실제 OpenStreetMap 기반 지도 타일과 지명을 사용해 검은 화면을 방지합니다.',
      },
    ],
    originalHeading: '오리지널 Timeline Visualizer 확인 안내',
    originalBody: 'MahlerLab이 개발·관리하는 오픈소스 원작 프로젝트입니다. 공식 배포 경로는 이 웹 앱, GitHub 저장소, Google Play의 타임라인 비주얼라이저 오리지널뿐입니다.',
    exportGuideLabel: 'Timeline.json 내보내기 가이드 (Android·iPhone)',
    restoreGuideLabel: 'Google 지도 타임라인 복원 안내',
    githubLabel: '공식 GitHub 저장소',
    playStoreLabel: 'Google Play 타임라인 비주얼라이저 오리지널',
  },
  ja: {
    title: 'Timeline Visualizer Original (公式) - Google マップ タイムライン無料動画作成',
    description: 'MahlerLab オリジナルの無料 Google マップ タイムライン可視化ツール。透かしなし・送信なしで大容量の Timeline.json を端末内で旅の MP4 動画に変換します。',
    ogTitle: 'Timeline Visualizer Original (公式) - Google マップ タイムライン無料動画作成',
    ogDescription: '透かしなし・無料で大容量の Timeline.json に対応。データ送信不要で端末内だけで MP4 を作成できます。',
    ogLocale: 'ja_JP',
    imageAlt: 'オリジナルの Timeline Visualizer。ピンク色の移動経路を表示した地図プレビュー。',
    howToHeading: 'Google マップのタイムラインを動画にする3ステップ',
    howToSteps: [
      {
        title: '1. Timeline.json を書き出す',
        body: 'Android は「端末の設定 > 位置情報 > 位置情報サービス > タイムライン > タイムライン データのエクスポート」。iPhone は「Google マップ > プロフィール写真 > 設定 > 位置情報とプライバシー（旧: 個人的なコンテンツ） > タイムライン データのエクスポート」から保存します。',
      },
      {
        title: '2. 期間を選んで端末内でプレビュー',
        body: 'Web アプリで JSON ファイルを選び、月の範囲または正確な日付を指定してプレビューします。ファイルはサーバーへ送信されません。',
      },
      {
        title: '3. 透かしなしの無料 MP4 を作成',
        body: '好みのアスペクト比と画質で MP4 動画を作成し、そのまま保存・共有できます。ログイン・課金・透かしは不要です。',
      },
    ],
    faqHeading: 'よくある質問',
    faq: [
      {
        question: '本当に無料で透かしはありませんか？',
        answer: 'はい。MahlerLab による公式の Timeline Visualizer Web アプリおよび Android アプリは無料で、MP4 保存に透かしや有料課金はありません。',
      },
      {
        question: 'Timeline.json の位置情報はサーバーに送信されますか？',
        answer: 'いいえ。解析と動画作成はすべて端末内で行われます。表示する地図範囲のタイル座標のみ地図プロバイダー（CARTO / Protomaps / OpenStreetMap）にリクエストされます。',
      },
      {
        question: 'Android と iPhone で Timeline.json を書き出す方法は？',
        answer: 'Android は端末の設定 > 位置情報 > 位置情報サービス > タイムライン > タイムライン データのエクスポートから保存します。iPhone・iPad は Google マップ > プロフィール写真 > 設定 > 位置情報とプライバシー（旧: 個人的なコンテンツ） > タイムライン データのエクスポートを使用してください。',
      },
      {
        question: 'ファイルが空、または過去の履歴が表示されないのはなぜですか？',
        answer: 'Google マップのタイムラインが端末保存方式になったため、機種変更や再インストール後は履歴が消えて見える場合があります。先に Google マップで暗号化バックアップを復元してから、新しく JSON ファイルを書き出してください。',
      },
      {
        question: 'iPhone でアプリを入れずに使えますか？',
        answer: 'はい。Safari 16.4 以降の iPhone や iPad でこのページを開けば、インストール不要でプレビューと MP4 作成ができます。共有メニューからホーム画面へ追加することもできます。',
      },
      {
        question: '他の類似サイト・アプリと公式オリジナルの違いは？',
        answer: 'このサイトは GitHub のオープンソース原著プロジェクト（MahlerLab）および Google Play の公式 Android アプリと連携しています。課金や透かしのある類似サイトとは異なり、無料・透かしなしで提供しています。',
      },
      {
        question: 'Timeline.json が 30MB を超える場合や、AI ツールで地図が真っ黒になる場合でも使えますか？',
        answer: 'はい。Timeline Visualizer Original は AI チャットへアップロードせず端末内で JSON を直接解析するため、30MB のアップロード上限はありません。ウェブ版は選択期間あたり最大 10 万地点までのため、期間が非常に長い場合は分割して選ぶか Android アプリをご利用ください。実際の OpenStreetMap ベース地図タイルと地名を使い、黒画面を防げます。',
      },
    ],
    originalHeading: '公式オリジナル版の確認',
    originalBody: 'MahlerLab が開発するオープンソースのオリジナルプロジェクトです。公式配布元はこのサイト、GitHub リポジトリ、Google Play の公式アプリのみです。',
    exportGuideLabel: 'Timeline.json 書き出しガイド（英語）',
    restoreGuideLabel: 'Google マップ タイムライン復元ガイド',
    githubLabel: '公式 GitHub リポジトリ',
    playStoreLabel: 'Google Play 公式アプリ',
  },
  'zh-CN': {
    title: 'Timeline Visualizer Original (官方原版) - 免费将 Google 地图时间轴制作成视频',
    description: 'MahlerLab 原版开源 Google 地图时间轴可视化工具。免费、无水印、不上传文件，支持在本地处理大型 Timeline.json 并生成 MP4 旅行视频。',
    ogTitle: 'Timeline Visualizer Original (官方原版) - 免费将 Google 地图时间轴制作成视频',
    ogDescription: '免费无水印的旅行路线视频工具，支持在设备本地处理大型 Timeline.json 并生成 MP4。',
    ogLocale: 'zh_CN',
    imageAlt: '原版 Timeline Visualizer。展示粉色行程轨迹的地图预览。',
    howToHeading: '三步将 Google 地图时间轴制作成视频',
    howToSteps: [
      {
        title: '1. 导出 Timeline.json',
        body: 'Android 请前往“手机设置 > 位置信息 > 位置服务 > 时间轴 > 导出时间轴数据”。iPhone 请打开“Google 地图 > 个人资料照片 > 设置 > 位置与隐私（原：个人内容）> 导出时间轴数据”。',
      },
      {
        title: '2. 选择日期并在本地预览',
        body: '打开网页应用并选择导出的 JSON 文件，按月份范围或具体日期预览路线，文件全程不会离开您的设备。',
      },
      {
        title: '3. 免费生成无水印 MP4',
        body: '选择画面比例和清晰度后即可导出 MP4 并保存或分享，无需登录、付费或担心水印。',
      },
    ],
    faqHeading: '常见问题',
    faq: [
      {
        question: 'Timeline Visualizer 真的免费且没有水印吗？',
        answer: '是的。MahlerLab 出品的官方网页版与 Android 应用均免费使用，导出 MP4 不含任何水印，也无需付费解锁。',
      },
      {
        question: '我的 Timeline.json 位置数据会上传到服务器吗？',
        answer: '不会。文件解析和视频渲染全部在本地设备完成，仅会向地图服务商（CARTO / Protomaps / OpenStreetMap）请求所查看区域的地图瓦片坐标。',
      },
      {
        question: '如何在 Android 和 iPhone 上导出 Timeline.json？',
        answer: 'Android：手机设置 > 位置信息 > 位置服务 > 时间轴 > 导出时间轴数据。iPhone/iPad：Google 地图 > 头像 > 设置 > 位置与隐私（原：个人内容）> 导出时间轴数据。',
      },
      {
        question: '为什么导出的文件是空的或缺少早期行程？',
        answer: 'Google 地图时间轴现已改为本地存储。更换手机或重装应用后，请先在 Google 地图中恢复加密备份，再重新导出新的 JSON 文件。',
      },
      {
        question: 'iPhone 可以不安装应用直接使用吗？',
        answer: '可以。在 iPhone 或 iPad 的 Safari 16.4 及以上版本中打开本页，即可直接预览并生成 MP4，也可通过分享菜单添加到主屏幕。',
      },
      {
        question: '官方版本与其他仿冒网站或应用有什么区别？',
        answer: '本项目是 GitHub 上 MahlerLab 的原始开源项目，并提供官方 Android 应用。与收费或带水印的仿冒网站不同，官方版本始终免费且无水印。',
      },
      {
        question: 'Timeline.json 超过 30MB 或在 AI 工具里出现黑屏/缺地图怎么办？',
        answer: 'Timeline Visualizer Original 在设备本地直接解析 JSON，无需上传到 AI 聊天工具，因此没有 30MB 上传限制。网页版单次所选时段最多支持 10 万个位置点；时间跨度很长时请分段选择，或改用 Android 应用。同时使用真实的 OpenStreetMap 地图瓦片和地名标签，避免黑屏。',
      },
    ],
    originalHeading: '确认您使用的是原版 Timeline Visualizer',
    originalBody: '由 MahlerLab 开源维护。官方渠道仅包括本网站、GitHub 仓库和 Google Play 上的 Timeline Visualizer Original。',
    exportGuideLabel: 'Timeline.json 导出指南（英文）',
    restoreGuideLabel: 'Google 地图时间轴恢复指南（英文）',
    githubLabel: '官方 GitHub 仓库',
    playStoreLabel: 'Google Play 官方应用',
  },
  'zh-TW': {
    title: 'Timeline Visualizer Original (官方原版) - 免費將 Google 地圖時間軸製作成影片',
    description: 'MahlerLab 原版開源 Google 地圖時間軸視覺化工具。免費、無浮水印、不上傳檔案，支援在本機處理大型 Timeline.json 並產生 MP4 旅遊影片。',
    ogTitle: 'Timeline Visualizer Original (官方原版) - 免費將 Google 地圖時間軸製作成影片',
    ogDescription: '免費無浮水印的旅遊路線影片工具，支援在裝置本機處理大型 Timeline.json 並產生 MP4。',
    ogLocale: 'zh_TW',
    imageAlt: '原版 Timeline Visualizer。顯示粉色行程軌跡的地圖預覽。',
    howToHeading: '三步驟將 Google 地圖時間軸製作成影片',
    howToSteps: [
      {
        title: '1. 匯出 Timeline.json',
        body: 'Android 請前往「手機設定 > 定位 > 定位服務 > 時間軸 > 匯出時間軸資料」。iPhone 請開啟「Google 地圖 > 個人資料相片 > 設定 > 位置與隱私（舊稱：個人內容）> 匯出時間軸資料」。',
      },
      {
        title: '2. 選擇日期並於本機預覽',
        body: '開啟網頁應用程式並選取匯出的 JSON 檔案，依月份範圍或確切日期預覽路線，檔案全程不會離開您的裝置。',
      },
      {
        title: '3. 免費產生無浮水印 MP4',
        body: '選擇畫面比例與畫質後即可匯出 MP4 並儲存或分享，無須登入、付費或擔心浮水印。',
      },
    ],
    faqHeading: '常見問題',
    faq: [
      {
        question: 'Timeline Visualizer 真的免費且沒有浮水印嗎？',
        answer: '是的。MahlerLab 製作的官方網頁版與 Android 應用程式皆免費使用，匯出 MP4 不含任何浮水印，也無須付費解鎖。',
      },
      {
        question: '我的 Timeline.json 位置資料會上傳到伺服器嗎？',
        answer: '不會。檔案解析與影片算繪全部在裝置本地完成，只會向地圖供應商（CARTO / Protomaps / OpenStreetMap）要求檢視區域的地圖圖磚座標。',
      },
      {
        question: '如何在 Android 和 iPhone 上匯出 Timeline.json？',
        answer: 'Android：手機設定 > 定位 > 定位服務 > 時間軸 > 匯出時間軸資料。iPhone/iPad：Google 地圖 > 個人資料相片 > 設定 > 位置與隱私（舊稱：個人內容）> 匯出時間軸資料。',
      },
      {
        question: '為什麼檔案是空的或缺少早期行程？',
        answer: 'Google 地圖時間軸現已改為裝置本機儲存。更換手機或重新安裝應用程式後，請先在 Google 地圖還原加密備份，再重新匯出新的 JSON 檔案。',
      },
      {
        question: 'iPhone 可以不安裝應用程式直接使用嗎？',
        answer: '可以。在 iPhone 或 iPad 的 Safari 16.4 以上版本開啟本頁，即可直接預覽與產生 MP4，也可透過分享選單加入主畫面。',
      },
      {
        question: '官方原版與其他仿冒網站或應用程式有何不同？',
        answer: '本專案是 GitHub 上 MahlerLab 的原始開源專案，並提供官方 Android 應用程式。與收費或加浮水印的仿冒網站不同，官方版本始終免費且無浮水印。',
      },
      {
        question: 'Timeline.json 超過 30MB 或在 AI 工具中出現黑畫面怎麼辦？',
        answer: 'Timeline Visualizer Original 直接在裝置本機解析 JSON，不需上傳到 AI 聊天工具，因此沒有 30MB 上傳限制。網頁版單次所選期間最多支援 10 萬個位置點；若時間過長請分段選取，或改用 Android 應用程式。同時使用真實的 OpenStreetMap 地圖圖磚與地名標籤，避免黑畫面。',
      },
    ],
    originalHeading: '確認您使用的是原版 Timeline Visualizer',
    originalBody: '由 MahlerLab 開源維護。官方管道僅包括本網站、GitHub 儲存庫以及 Google Play 上的 Timeline Visualizer Original。',
    exportGuideLabel: 'Timeline.json 匯出指南（英文）',
    restoreGuideLabel: 'Google 地圖時間軸還原指南（英文）',
    githubLabel: '官方 GitHub 儲存庫',
    playStoreLabel: 'Google Play 官方應用程式',
  },
  es: {
    title: 'Timeline Visualizer Original (Oficial) - Cronología Google Maps a vídeo',
    description: 'Visualizador original y oficial de la cronología de Google Maps por MahlerLab. Convierte archivos Timeline.json grandes en MP4 gratis y sin subidas.',
    ogTitle: 'Timeline Visualizer Original (Oficial) - Cronología Google Maps a vídeo',
    ogDescription: 'Crea un vídeo MP4 de tus viajes sin marca de agua ni registro, apto para archivos Timeline.json grandes y procesado localmente.',
    ogLocale: 'es_ES',
    imageAlt: 'El Timeline Visualizer original. Una vista previa del mapa con rutas de viaje en rosa.',
    howToHeading: 'Cómo convertir tu cronología de Google Maps en vídeo',
    howToSteps: [
      {
        title: '1. Exporta Timeline.json',
        body: 'En Android: Ajustes > Ubicación > Servicios de ubicación > Cronología > Exportar datos de la cronología. En iPhone: Google Maps > foto de perfil > Ajustes > Ubicación y privacidad (antes Contenido personal) > Exportar datos de la cronología.',
      },
      {
        title: '2. Elige fechas y previsualiza en privado',
        body: 'Abre la aplicación web, selecciona el JSON exportado, elige un rango de meses o fechas exactas y mira la vista previa en el navegador. El archivo no sale de tu dispositivo.',
      },
      {
        title: '3. Crea un MP4 gratis sin marca de agua',
        body: 'Genera el vídeo en el formato y la calidad que prefieras y descárgalo o compártelo al instante sin cuenta, pagos ni marca de agua.',
      },
    ],
    faqHeading: 'Preguntas frecuentes',
    faq: [
      {
        question: '¿Timeline Visualizer es realmente gratis y sin marca de agua?',
        answer: 'Sí. Tanto la aplicación web oficial como la app de Android de MahlerLab son gratuitas y generan vídeos MP4 sin marca de agua ni muros de pago.',
      },
      {
        question: '¿Se sube mi archivo Timeline.json a un servidor?',
        answer: 'No. El análisis y la creación del vídeo ocurren localmente en tu dispositivo. Solo se solicitan las teselas del mapa visible al proveedor (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: '¿Cómo exporto Timeline.json en Android y iPhone?',
        answer: 'En Android abre Ajustes > Ubicación > Servicios de ubicación > Cronología > Exportar datos de la cronología. En iPhone o iPad abre Google Maps > foto de perfil > Ajustes > Ubicación y privacidad > Exportar datos de la cronología.',
      },
      {
        question: '¿Por qué mi archivo está vacío o faltan viajes antiguos?',
        answer: 'Google ahora guarda la cronología en el dispositivo. Si cambiaste de móvil o reinstalaste Maps, restaura primero tu copia de seguridad cifrada en Google Maps y vuelve a exportar el archivo JSON.',
      },
      {
        question: '¿Funciona en iPhone sin instalar ninguna app?',
        answer: 'Sí. Abre esta página en Safari 16.4 o posterior para previsualizar y crear vídeos MP4 desde el navegador. También puedes añadirla a la pantalla de inicio.',
      },
      {
        question: '¿En qué se diferencia la versión oficial de otras páginas similares?',
        answer: 'Es el proyecto original de código abierto creado por MahlerLab en GitHub y en Google Play (Timeline Visualizer Original), gratuito y sin marca de agua frente a clones de pago.',
      },
      {
        question: '¿Funciona si mi Timeline.json supera los 30 MB o las herramientas de IA muestran un mapa negro?',
        answer: 'Sí. Timeline Visualizer Original lee el JSON localmente sin subirlo a un chat de IA, así que no tiene límite de 30 MB. En la web cada periodo admite hasta 100.000 ubicaciones; si es muy largo, divídelo en rangos más cortos o usa la app de Android. Además renderiza mapas reales de OpenStreetMap para evitar pantallas negras.',
      },
    ],
    originalHeading: 'Verifica que usas el Timeline Visualizer original',
    originalBody: 'Proyecto de código abierto creado por MahlerLab. Los canales oficiales son esta web, el repositorio de GitHub y Timeline Visualizer Original en Google Play.',
    exportGuideLabel: 'Guía para exportar Timeline.json (en inglés)',
    restoreGuideLabel: 'Guía para restaurar la cronología de Google Maps (en inglés)',
    githubLabel: 'Repositorio oficial en GitHub',
    playStoreLabel: 'Timeline Visualizer Original en Google Play',
  },
  fr: {
    title: 'Timeline Visualizer Original (Officiel) - Chronologie Google Maps en vidéo',
    description: 'Outil original et officiel par MahlerLab pour convertir des fichiers Timeline.json volumineux en vidéo MP4 gratuite sans filigrane ni envoi.',
    ogTitle: 'Timeline Visualizer Original (Officiel) - Chronologie Google Maps en vidéo',
    ogDescription: 'Transformez vos fichiers Timeline.json volumineux en vidéo de voyage gratuite sans filigrane. Traitement local sans compte.',
    ogLocale: 'fr_FR',
    imageAlt: 'Le Timeline Visualizer original. Aperçu de carte avec des trajets de voyage en rose.',
    howToHeading: 'Comment transformer votre chronologie Google Maps en vidéo',
    howToSteps: [
      {
        title: '1. Exportez Timeline.json',
        body: 'Sur Android : Paramètres > Position > Services de localisation > Chronologie > Exporter les données. Sur iPhone : Google Maps > photo de profil > Paramètres > Localisation et confidentialité (anciennement Contenu personnel) > Exporter les données de chronologie.',
      },
      {
        title: '2. Choisissez les dates et prévisualisez en privé',
        body: 'Ouvrez l’application web, importez le fichier JSON, choisissez une période et prévisualisez votre trajet directement dans le navigateur. Rien n’est envoyé.',
      },
      {
        title: '3. Créez un MP4 gratuit sans filigrane',
        body: 'Exportez votre vidéo MP4 dans le format souhaité et téléchargez-la ou partagez-la immédiatement, sans compte, frais ni filigrane.',
      },
    ],
    faqHeading: 'Questions fréquentes',
    faq: [
      {
        question: 'Timeline Visualizer est-il vraiment gratuit et sans filigrane ?',
        answer: 'Oui. L’application web officielle et l’application Android de MahlerLab sont entièrement gratuites, sans filigrane et sans paiement requis pour exporter en MP4.',
      },
      {
        question: 'Mon fichier Timeline.json est-il envoyé vers un serveur ?',
        answer: 'Non. L’analyse et le rendu vidéo s’effectuent localement sur votre appareil. Seules les tuiles de carte nécessaires à l’affichage sont demandées à CARTO / Protomaps / OpenStreetMap.',
      },
      {
        question: 'Comment exporter Timeline.json sur Android et iPhone ?',
        answer: 'Sur Android : Paramètres > Position > Services de localisation > Chronologie > Exporter les données. Sur iPhone ou iPad : Google Maps > photo de profil > Paramètres > Localisation et confidentialité > Exporter les données de chronologie.',
      },
      {
        question: 'Pourquoi mon fichier est-il vide ou incomplet ?',
        answer: 'Google stocke désormais la chronologie sur l’appareil. Après un changement de téléphone, restaurez d’abord votre sauvegarde chiffrée dans Google Maps puis exportez un nouveau JSON.',
      },
      {
        question: 'Cela fonctionne-t-il sur iPhone sans installer d’application ?',
        answer: 'Oui. Utilisez Safari 16.4 ou plus récent sur iPhone ou iPad pour prévisualiser et créer des vidéos MP4 directement dans le navigateur.',
      },
      {
        question: 'Quelle différence entre la version officielle et les copies ?',
        answer: 'Il s’agit du projet open source original de MahlerLab sur GitHub et de l’application Timeline Visualizer Original sur Google Play, gratuit et sans filigrane.',
      },
      {
        question: 'Mon fichier Timeline.json dépasse 30 Mo ou une IA affiche une carte noire. Est-ce compatible ?',
        answer: 'Oui. Timeline Visualizer Original lit le JSON localement sans l’envoyer vers un outil d’IA, donc sans limite de 30 Mo. Sur le web, chaque période accepte jusqu’à 100 000 positions ; pour une très longue période, découpez-la ou utilisez l’app Android. De vraies tuiles OpenStreetMap évitent les écrans noirs.',
      },
    ],
    originalHeading: 'Vérifiez que vous utilisez la version originale',
    originalBody: 'Projet open source créé par MahlerLab. Les sources officielles sont ce site, le dépôt GitHub et Timeline Visualizer Original sur Google Play.',
    exportGuideLabel: 'Guide d’export Timeline.json (en anglais)',
    restoreGuideLabel: 'Guide de restauration de la chronologie Google Maps (en anglais)',
    githubLabel: 'Dépôt GitHub officiel',
    playStoreLabel: 'Timeline Visualizer Original sur Google Play',
  },
  de: {
    title: 'Timeline Visualizer Original (Offiziell) - Google Maps Zeitachse als Video',
    description: 'Originaler, offizieller Google Maps Timeline Visualizer von MahlerLab. Erstelle kostenlose MP4-Reisevideos ohne Wasserzeichen aus großen Timeline.json-Dateien lokal.',
    ogTitle: 'Timeline Visualizer Original (Offiziell) - Google Maps Zeitachse als Video',
    ogDescription: 'Erstelle kostenlose Reisevideos ohne Wasserzeichen aus großen Timeline.json-Dateien. Kein Upload, kein Konto.',
    ogLocale: 'de_DE',
    imageAlt: 'Der originale Timeline Visualizer. Kartenvorschau mit rosafarbenen Reiserouten.',
    howToHeading: 'So wird deine Google Maps-Zeitachse zum Video',
    howToSteps: [
      {
        title: '1. Timeline.json exportieren',
        body: 'Unter Android: Einstellungen > Standort > Standortdienste > Zeitachse > Zeitachsendaten exportieren. Auf dem iPhone: Google Maps > Profilbild > Einstellungen > Standort & Datenschutz (früher Persönliche Inhalte) > Zeitachsendaten exportieren.',
      },
      {
        title: '2. Zeitraum wählen & lokal ansehen',
        body: 'Öffne die Web-App, wähle deine exportierte JSON-Datei und einen Zeitraum für die Vorschau. Die Datei bleibt jederzeit auf deinem Gerät.',
      },
      {
        title: '3. Kostenloses MP4 ohne Wasserzeichen erstellen',
        body: 'Exportiere dein Reisevideo als MP4 im gewünschten Format und teile oder speichere es direkt ohne Anmeldung, Gebühr oder Wasserzeichen.',
      },
    ],
    faqHeading: 'Häufige Fragen',
    faq: [
      {
        question: 'Ist Timeline Visualizer wirklich kostenlos und ohne Wasserzeichen?',
        answer: 'Ja. Die offizielle Web-App und die Android-App von MahlerLab sind kostenlos und erstellen MP4-Videos ohne Wasserzeichen oder Bezahlschranke.',
      },
      {
        question: 'Wird meine Timeline.json auf einen Server hochgeladen?',
        answer: 'Nein. Analyse und Video-Rendering laufen vollständig lokal auf deinem Gerät. Nur die benötigten Kartenkacheln werden bei CARTO / Protomaps / OpenStreetMap abgerufen.',
      },
      {
        question: 'Wie exportiere ich Timeline.json unter Android und iPhone?',
        answer: 'Android: Einstellungen > Standort > Standortdienste > Zeitachse > Zeitachsendaten exportieren. iPhone/iPad: Google Maps > Profilbild > Einstellungen > Standort & Datenschutz > Zeitachsendaten exportieren.',
      },
      {
        question: 'Warum ist meine Datei leer oder es fehlen ältere Reisen?',
        answer: 'Google speichert die Zeitachse jetzt lokal auf dem Gerät. Nach einem Gerätewechsel stelle zuerst dein verschlüsseltes Backup in Google Maps wieder her und exportiere danach eine neue JSON-Datei.',
      },
      {
        question: 'Funktioniert es auf dem iPhone ohne App-Installation?',
        answer: 'Ja. Öffne diese Seite in Safari 16.4 oder neuer, um Vorschauen und MP4-Videos direkt im Browser zu erstellen.',
      },
      {
        question: 'Wie unterscheidet sich das Original von Nachahmern?',
        answer: 'Dies ist das originale Open-Source-Projekt von MahlerLab auf GitHub und Google Play (Timeline Visualizer Original) und bleibt dauerhaft kostenlos ohne Wasserzeichen.',
      },
      {
        question: 'Meine Timeline.json ist über 30 MB groß oder KI-Tools zeigen eine schwarze Karte. Funktioniert es hier?',
        answer: 'Ja. Timeline Visualizer Original liest die JSON-Datei lokal ohne Upload an einen KI-Chat, daher gibt es kein 30-MB-Limit. Im Web sind bis zu 100.000 Positionen pro Zeitraum möglich; teile sehr lange Zeiträume auf oder nutze die Android-App. Echte OpenStreetMap-Kartenkacheln verhindern schwarze Bildschirme.',
      },
    ],
    originalHeading: 'Prüfe, ob du das Original nutzt',
    originalBody: 'Open-Source-Projekt von MahlerLab. Offizielle Quellen sind nur diese Website, das GitHub-Repository und Timeline Visualizer Original bei Google Play.',
    exportGuideLabel: 'Timeline.json-Export-Anleitung (Englisch)',
    restoreGuideLabel: 'Anleitung zur Wiederherstellung der Zeitachse (Englisch)',
    githubLabel: 'Offizielles GitHub-Repository',
    playStoreLabel: 'Timeline Visualizer Original bei Google Play',
  },
  'pt-BR': {
    title: 'Timeline Visualizer Original (Oficial) - Linha do tempo Google Maps em vídeo',
    description: 'Visualizador original e oficial da Linha do tempo do Google Maps por MahlerLab. Gere vídeos MP4 grátis sem marca d’água com arquivos Timeline.json grandes.',
    ogTitle: 'Timeline Visualizer Original (Oficial) - Linha do tempo Google Maps em vídeo',
    ogDescription: 'Crie vídeos MP4 de viagem grátis, sem marca d’água, com arquivos Timeline.json grandes processados localmente.',
    ogLocale: 'pt_BR',
    imageAlt: 'O Timeline Visualizer original. Prévia de mapa com trajetos de viagem em rosa.',
    howToHeading: 'Como transformar sua Linha do tempo do Google Maps em vídeo',
    howToSteps: [
      {
        title: '1. Exporte o Timeline.json',
        body: 'No Android: Configurações > Localização > Serviços de localização > Linha do tempo > Exportar dados da Linha do tempo. No iPhone: Google Maps > foto do perfil > Configurações > Local e privacidade (antes Conteúdo pessoal) > Exportar dados da Linha do tempo.',
      },
      {
        title: '2. Escolha o período e visualize em privado',
        body: 'Abra o app web, selecione seu arquivo JSON exportado, escolha meses ou datas exatas e veja a prévia no navegador. O arquivo não sai do dispositivo.',
      },
      {
        title: '3. Crie um MP4 grátis sem marca d’água',
        body: 'Exporte o vídeo no formato e na qualidade desejados e baixe ou compartilhe na hora, sem login, cobrança ou marca d’água.',
      },
    ],
    faqHeading: 'Perguntas frequentes',
    faq: [
      {
        question: 'O Timeline Visualizer é mesmo grátis e sem marca d’água?',
        answer: 'Sim. Tanto o app web oficial quanto o app Android da MahlerLab são gratuitos e geram vídeos MP4 sem marca d’água ou cobrança.',
      },
      {
        question: 'Meu arquivo Timeline.json é enviado para algum servidor?',
        answer: 'Não. A leitura e a renderização do vídeo acontecem localmente no seu dispositivo. Apenas os blocos do mapa exibido são solicitados ao provedor (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: 'Como exportar o Timeline.json no Android e no iPhone?',
        answer: 'No Android: Configurações > Localização > Serviços de localização > Linha do tempo > Exportar dados. No iPhone ou iPad: Google Maps > foto do perfil > Configurações > Local e privacidade > Exportar dados da Linha do tempo.',
      },
      {
        question: 'Por que meu arquivo está vazio ou sem viagens antigas?',
        answer: 'O Google passou a guardar a Linha do tempo no próprio aparelho. Ao trocar de celular, restaure primeiro o backup criptografado no Google Maps e exporte um novo JSON.',
      },
      {
        question: 'Funciona no iPhone sem instalar aplicativo?',
        answer: 'Sim. Abra esta página no Safari 16.4 ou mais recente para criar e baixar vídeos MP4 diretamente pelo navegador.',
      },
      {
        question: 'Qual é a diferença entre o oficial e outros sites parecidos?',
        answer: 'Este é o projeto original de código aberto da MahlerLab no GitHub e no Google Play (Timeline Visualizer Original), gratuito e sem marca d’água.',
      },
      {
        question: 'Meu Timeline.json passa de 30 MB ou ferramentas de IA mostram tela preta. Funciona aqui?',
        answer: 'Sim. O Timeline Visualizer Original lê o JSON localmente sem enviar para chats de IA, então não há limite de 30 MB. Na web, cada período aceita até 100.000 pontos; se for muito longo, divida as datas ou use o app Android. Mapas reais baseados em OpenStreetMap evitam telas pretas.',
      },
    ],
    originalHeading: 'Confirme que você está no Timeline Visualizer original',
    originalBody: 'Projeto de código aberto criado por MahlerLab. Os canais oficiais são este site, o repositório no GitHub e Timeline Visualizer Original no Google Play.',
    exportGuideLabel: 'Guia de exportação do Timeline.json (em inglês)',
    restoreGuideLabel: 'Guia para restaurar a Linha do tempo do Google Maps (em inglês)',
    githubLabel: 'Repositório oficial no GitHub',
    playStoreLabel: 'Timeline Visualizer Original no Google Play',
  },
  id: {
    title: 'Timeline Visualizer Original (Resmi) - Ubah Linimasa Google Maps Jadi Video',
    description: 'Timeline Visualizer asli dan resmi dari MahlerLab. Ubah file Timeline.json besar dari Linimasa Google Maps jadi video MP4 gratis tanpa watermark dan tanpa unggah.',
    ogTitle: 'Timeline Visualizer Original (Resmi) - Ubah Linimasa Google Maps Jadi Video',
    ogDescription: 'Buat video perjalanan dari Linimasa Google Maps gratis, tanpa watermark, dan mendukung file Timeline.json besar di perangkat.',
    ogLocale: 'id_ID',
    imageAlt: 'Timeline Visualizer asli. Pratinjau peta dengan jejak perjalanan berwarna merah muda.',
    howToHeading: 'Cara mengubah Linimasa Google Maps jadi video',
    howToSteps: [
      {
        title: '1. Ekspor Timeline.json',
        body: 'Di Android: Setelan ponsel > Lokasi > Layanan lokasi > Linimasa > Ekspor data Linimasa. Di iPhone: Google Maps > foto profil > Setelan > Lokasi & Privasi (sebelumnya Konten pribadi) > Ekspor data Linimasa.',
      },
      {
        title: '2. Pilih tanggal & pratinjau secara pribadi',
        body: 'Buka aplikasi web, pilih file JSON hasil ekspor, tentukan rentang bulan atau tanggal spesifik, lalu lihat pratinjau di browser. File tidak pernah diunggah.',
      },
      {
        title: '3. Buat video MP4 gratis tanpa watermark',
        body: 'Ekspor animasi perjalanan sebagai MP4 dengan rasio dan kualitas pilihan Anda. Unduh atau bagikan langsung tanpa login, biaya, atau watermark.',
      },
    ],
    faqHeading: 'Pertanyaan yang sering diajukan',
    faq: [
      {
        question: 'Apakah Timeline Visualizer benar-benar gratis dan tanpa watermark?',
        answer: 'Ya. Aplikasi web resmi dan aplikasi Android Timeline Visualizer Asli oleh MahlerLab gratis digunakan tanpa watermark dan tanpa biaya untuk mengunduh MP4.',
      },
      {
        question: 'Apakah file lokasi Timeline.json saya diunggah ke server?',
        answer: 'Tidak. Pembacaan data dan pembuatan video sepenuhnya berjalan lokal di perangkat Anda. Hanya koordinat petak peta untuk area yang ditampilkan yang diminta ke penyedia peta (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: 'Bagaimana cara ekspor Timeline.json di Android dan iPhone?',
        answer: 'Di Android: Setelan ponsel > Lokasi > Layanan lokasi > Linimasa > Ekspor data Linimasa. Di iPhone atau iPad: Google Maps > foto profil > Setelan > Lokasi & Privasi (sebelumnya Konten pribadi) > Ekspor data Linimasa.',
      },
      {
        question: 'Kenapa file Linimasa kosong atau perjalanan lama tidak muncul?',
        answer: 'Google sekarang menyimpan data Linimasa di perangkat. Jika Anda ganti HP atau instal ulang Google Maps, pulihkan cadangan terenkripsi di Google Maps terlebih dahulu lalu ekspor ulang file JSON baru.',
      },
      {
        question: 'Apakah bisa dipakai di iPhone tanpa instal aplikasi?',
        answer: 'Bisa. Buka halaman ini di Safari 16.4 atau lebih baru untuk melihat pratinjau dan membuat video MP4 langsung di browser, atau tambahkan ke Layar Utama.',
      },
      {
        question: 'Apa bedanya Timeline Visualizer Asli dengan situs tiruan lainnya?',
        answer: 'Ini adalah proyek open-source asli karya MahlerLab di GitHub yang terhubung dengan aplikasi Timeline Visualizer Asli di Google Play. Berbeda dari situs berbayar atau ber-watermark, versi resmi tetap gratis tanpa watermark.',
      },
      {
        question: 'File Timeline.json saya lebih dari 30 MB atau hasil di AI jadi layar hitam. Apakah bisa di sini?',
        answer: 'Bisa. Timeline Visualizer Original membaca JSON langsung di perangkat tanpa diunggah ke chatbot AI, jadi tidak ada batas unggah 30 MB. Di web, setiap rentang tanggal mendukung hingga 100.000 lokasi; jika periode sangat panjang, bagi jadi beberapa bagian atau gunakan aplikasi Android. Peta asli OpenStreetMap mencegah layar hitam.',
      },
    ],
    originalHeading: 'Pastikan Anda memakai Timeline Visualizer Asli',
    originalBody: 'Dikembangkan sebagai proyek open-source oleh MahlerLab. Jalur resmi hanya situs ini, repositori GitHub, dan Timeline Visualizer Asli di Google Play.',
    exportGuideLabel: 'Panduan ekspor Timeline.json (Android & iPhone)',
    restoreGuideLabel: 'Panduan memulihkan Linimasa Google Maps',
    githubLabel: 'Repositori GitHub resmi',
    playStoreLabel: 'Timeline Visualizer Asli di Google Play',
  },
  vi: {
    title: 'Timeline Visualizer Original (Chính thức) - Video Dòng thời gian Google Maps',
    description: 'Công cụ gốc chính thức và miễn phí từ MahlerLab. Chuyển tệp Timeline.json lớn thành video MP4 không watermark ngay trên thiết bị, không tải lên.',
    ogTitle: 'Timeline Visualizer Original (Chính thức) - Video Dòng thời gian Google Maps',
    ogDescription: 'Tạo video hành trình MP4 miễn phí, không watermark, hỗ trợ tệp Timeline.json lớn và xử lý cục bộ trên thiết bị.',
    ogLocale: 'vi_VN',
    imageAlt: 'Timeline Visualizer nguyên bản. Bản xem trước bản đồ với hành trình màu hồng.',
    howToHeading: 'Cách biến Dòng thời gian Google Maps thành video',
    howToSteps: [
      {
        title: '1. Xuất tệp Timeline.json',
        body: 'Trên Android: Cài đặt > Vị trí > Dịch vụ vị trí > Dòng thời gian > Xuất dữ liệu trên Dòng thời gian. Trên iPhone: Google Maps > ảnh hồ sơ > Cài đặt > Vị trí và quyền riêng tư (trước đây là Nội dung cá nhân) > Xuất dữ liệu trên Dòng thời gian.',
      },
      {
        title: '2. Chọn ngày và xem trước riêng tư',
        body: 'Mở ứng dụng web, chọn tệp JSON đã xuất, chọn khoảng tháng hoặc ngày cụ thể rồi xem trước ngay trên trình duyệt. Tệp luôn ở trên thiết bị của bạn.',
      },
      {
        title: '3. Tạo video MP4 miễn phí không watermark',
        body: 'Xuất video MP4 theo tỷ lệ khung hình và độ phân giải mong muốn, tải về hoặc chia sẻ ngay mà không cần tài khoản, phí hay watermark.',
      },
    ],
    faqHeading: 'Câu hỏi thường gặp',
    faq: [
      {
        question: 'Timeline Visualizer có thực sự miễn phí và không có watermark không?',
        answer: 'Có. Ứng dụng web chính thức và ứng dụng Android của MahlerLab đều miễn phí và xuất MP4 không có watermark hay tường phí.',
      },
      {
        question: 'Tệp vị trí Timeline.json có bị tải lên máy chủ không?',
        answer: 'Không. Toàn bộ việc đọc dữ liệu và kết xuất video diễn ra trên thiết bị của bạn. Chỉ tọa độ ô bản đồ cần hiển thị mới được gửi tới nhà cung cấp bản đồ (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: 'Làm sao để xuất Timeline.json trên Android và iPhone?',
        answer: 'Android: Cài đặt > Vị trí > Dịch vụ vị trí > Dòng thời gian > Xuất dữ liệu trên Dòng thời gian. iPhone/iPad: Google Maps > ảnh hồ sơ > Cài đặt > Vị trí và quyền riêng tư > Xuất dữ liệu trên Dòng thời gian.',
      },
      {
        question: 'Vì sao tệp trống hoặc thiếu các chuyến đi cũ?',
        answer: 'Google hiện lưu Dòng thời gian ngay trên thiết bị. Sau khi đổi máy hoặc cài lại Google Maps, hãy khôi phục bản sao lưu mã hóa trong Google Maps trước rồi xuất lại tệp JSON mới.',
      },
      {
        question: 'Có dùng được trên iPhone mà không cần cài ứng dụng không?',
        answer: 'Có. Mở trang này bằng Safari 16.4 trở lên để xem trước và tạo MP4 ngay trong trình duyệt, hoặc thêm vào Màn hình chính.',
      },
      {
        question: 'Bản chính thức khác gì với các trang web tương tự?',
        answer: 'Đây là dự án mã nguồn mở gốc của MahlerLab trên GitHub và ứng dụng Timeline Visualizer Original trên Google Play, miễn phí và không watermark.',
      },
      {
        question: 'Tệp Timeline.json lớn hơn 30 MB hoặc công cụ AI hiển thị bản đồ đen có dùng được không?',
        answer: 'Có. Timeline Visualizer Original xử lý JSON trực tiếp trên thiết bị mà không tải lên chatbot AI, nên không có giới hạn tải lên 30 MB. Trên web, mỗi khoảng ngày hỗ trợ tối đa 100.000 điểm vị trí; nếu giai đoạn quá dài, hãy chia nhỏ khoảng ngày hoặc dùng ứng dụng Android. Bản đồ thật OpenStreetMap tránh màn hình đen.',
      },
    ],
    originalHeading: 'Kiểm tra đúng Timeline Visualizer nguyên bản',
    originalBody: 'Dự án mã nguồn mở do MahlerLab phát triển. Các kênh chính thức gồm trang web này, kho GitHub và Timeline Visualizer Original trên Google Play.',
    exportGuideLabel: 'Hướng dẫn xuất Timeline.json (tiếng Anh)',
    restoreGuideLabel: 'Hướng dẫn khôi phục Dòng thời gian Google Maps (tiếng Anh)',
    githubLabel: 'Kho GitHub chính thức',
    playStoreLabel: 'Timeline Visualizer Original trên Google Play',
  },
  ms: {
    title: 'Timeline Visualizer Original (Rasmi) - Tukar Garis Masa Google Maps ke Video',
    description: 'Timeline Visualizer asli dan rasmi oleh MahlerLab. Tukar fail Timeline.json besar kepada video MP4 percuma tanpa watermark terus pada peranti tanpa muat naik.',
    ogTitle: 'Timeline Visualizer Original (Rasmi) - Tukar Garis Masa Google Maps ke Video',
    ogDescription: 'Cipta video perjalanan MP4 percuma tanpa watermark dengan sokongan fail Timeline.json besar secara peribadi pada peranti anda.',
    ogLocale: 'ms_MY',
    imageAlt: 'Timeline Visualizer yang asal. Pratonton peta dengan laluan perjalanan berwarna merah jambu.',
    howToHeading: 'Cara menukar Garis Masa Google Maps kepada video',
    howToSteps: [
      {
        title: '1. Eksport Timeline.json',
        body: 'Pada Android: Tetapan telefon > Lokasi > Perkhidmatan lokasi > Garis Masa > Eksport data Garis Masa. Pada iPhone: Google Maps > foto profil > Tetapan > Lokasi & Privasi (dahulu Kandungan peribadi) > Eksport data Garis Masa.',
      },
      {
        title: '2. Pilih tarikh & pratonton secara peribadi',
        body: 'Buka aplikasi web, pilih fail JSON yang dieksport, tetapkan julat bulan atau tarikh tepat, dan pratonton terus dalam pelayar. Fail kekal pada peranti anda.',
      },
      {
        title: '3. Cipta video MP4 percuma tanpa watermark',
        body: 'Eksport animasi perjalanan sebagai MP4 dalam nisbah dan kualiti pilihan anda. Muat turun atau kongsi serta-merta tanpa log masuk, bayaran, atau watermark.',
      },
    ],
    faqHeading: 'Soalan lazim',
    faq: [
      {
        question: 'Adakah Timeline Visualizer benar-benar percuma dan tanpa watermark?',
        answer: 'Ya. Aplikasi web rasmi dan aplikasi Android Timeline Visualizer Asli oleh MahlerLab adalah percuma sepenuhnya tanpa watermark atau sekatan berbayar.',
      },
      {
        question: 'Adakah fail lokasi Timeline.json saya dimuat naik ke pelayan?',
        answer: 'Tidak. Pemprosesan dan pemaparan video dijalankan sepenuhnya pada peranti anda. Hanya koordinat jubin peta kawasan yang dilihat diminta daripada pembekal peta (CARTO / Protomaps / OpenStreetMap).',
      },
      {
        question: 'Bagaimana cara eksport Timeline.json pada Android dan iPhone?',
        answer: 'Pada Android: Tetapan telefon > Lokasi > Perkhidmatan lokasi > Garis Masa > Eksport data Garis Masa. Pada iPhone atau iPad: Google Maps > foto profil > Tetapan > Lokasi & Privasi (dahulu Kandungan peribadi) > Eksport data Garis Masa.',
      },
      {
        question: 'Mengapa fail Garis Masa kosong atau perjalanan lama hilang?',
        answer: 'Google kini menyimpan Garis Masa pada peranti. Jika anda menukar telefon atau memasang semula Google Maps, pulihkan sandaran tersulit dalam Google Maps dahulu sebelum mengeksport fail JSON baharu.',
      },
      {
        question: 'Boleh digunakan pada iPhone tanpa memasang aplikasi?',
        answer: 'Boleh. Buka halaman ini dalam Safari 16.4 atau lebih baharu untuk pratonton dan mencipta MP4 terus dalam pelayar, atau tambah ke Skrin Utama.',
      },
      {
        question: 'Apakah perbezaan Timeline Visualizer Asli daripada laman lain?',
        answer: 'Ini ialah projek sumber terbuka asal oleh MahlerLab di GitHub yang dipautkan dengan Timeline Visualizer Asli di Google Play, kekal percuma tanpa watermark.',
      },
      {
        question: 'Fail Timeline.json saya melebihi 30 MB atau alat AI memaparkan peta hitam. Boleh guna di sini?',
        answer: 'Boleh. Timeline Visualizer Original membaca JSON terus pada peranti tanpa dimuat naik ke chatbot AI, jadi tiada had muat naik 30 MB. Di web, setiap julat tarikh menyokong sehingga 100,000 lokasi; jika tempoh terlalu panjang, bahagikan kepada julat lebih pendek atau guna aplikasi Android. Peta sebenar OpenStreetMap mengelakkan skrin hitam.',
      },
    ],
    originalHeading: 'Pastikan anda menggunakan Timeline Visualizer Asli',
    originalBody: 'Projek sumber terbuka yang dibangunkan oleh MahlerLab. Saluran rasmi hanyalah laman ini, repositori GitHub, dan Timeline Visualizer Asli di Google Play.',
    exportGuideLabel: 'Panduan eksport Timeline.json (Android & iPhone)',
    restoreGuideLabel: 'Panduan memulihkan Garis Masa Google Maps',
    githubLabel: 'Repositori GitHub rasmi',
    playStoreLabel: 'Timeline Visualizer Asli di Google Play',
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

export function localeCanonicalUrl(locale: LocaleTag): string {
  return `${SITE_URL}${localeLandingPath(locale)}`;
}

export function renderHreflangTags(): string {
  const lines = LOCALES.map(
    (tag) => `  <link rel="alternate" hreflang="${tag}" href="${localeCanonicalUrl(tag)}">`,
  );
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${SITE_URL}">`);
  return lines.join('\n');
}

export function renderJsonLd(locale: LocaleTag): string {
  const seo = LANDING_SEO[locale];
  const url = localeCanonicalUrl(locale);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'Timeline Visualizer Original',
        alternateName: 'Timeline Visualizer',
        url,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web, iOS, Android',
        inLanguage: locale,
        isAccessibleForFree: true,
        description: seo.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        author: {
          '@type': 'Organization',
          name: 'MahlerLab',
          url: `${SITE_ORIGIN}/`,
        },
        sameAs: [GITHUB_URL, PLAY_STORE_URL],
      },
      {
        '@type': 'FAQPage',
        inLanguage: locale,
        mainEntity: seo.faq.map((item) => ({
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
  return `  <script type="application/ld+json" id="seo-jsonld">${safeJson}</script>`;
}

export function renderSeoSectionHtml(locale: LocaleTag): string {
  const seo = LANDING_SEO[locale];
  const exportPath = exportGuidePath(locale);
  const restorePath = restoreGuidePath(locale);
  const exportHreflang = guideResolvedLocale('export-timeline', locale) !== locale ? ' hreflang="en"' : '';
  const restoreHreflang = guideResolvedLocale('restore-timeline', locale) !== locale ? ' hreflang="en"' : '';
  const stepsHtml = seo.howToSteps
    .map(
      (step) =>
        `      <li class="seo-step"><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.body)}</p></li>`,
    )
    .join('\n');
  const faqHtml = seo.faq
    .map((item, idx) => {
      let answerHtml = escapeHtml(item.answer);
      if (idx === 2) {
        answerHtml = `${answerHtml} <a href="${exportPath}"${exportHreflang}>${escapeHtml(seo.exportGuideLabel)}</a>.`;
      } else if (idx === 3) {
        answerHtml = `${answerHtml} <a href="${restorePath}"${restoreHreflang}>${escapeHtml(seo.restoreGuideLabel)}</a>.`;
      }
      return `      <details class="seo-faq-item"><summary>${escapeHtml(item.question)}</summary><p>${answerHtml}</p></details>`;
    })
    .join('\n');
  return `<section id="seo-guide" class="seo-guide" data-locale="${locale}" aria-labelledby="seo-howto-heading">
    <h2 id="seo-howto-heading">${escapeHtml(seo.howToHeading)}</h2>
    <ol class="seo-steps">
${stepsHtml}
    </ol>
    <div class="seo-faq">
      <h2>${escapeHtml(seo.faqHeading)}</h2>
${faqHtml}
    </div>
    <div class="seo-original">
      <h2>${escapeHtml(seo.originalHeading)}</h2>
      <p>${escapeHtml(seo.originalBody)}</p>
      <div class="seo-original-links">
        <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(seo.githubLabel)}</a>
        <a href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(seo.playStoreLabel)}</a>
      </div>
    </div>
  </section>`;
}

function replaceBlock(html: string, startMarker: string, endMarker: string, content: string): string {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`Missing SEO marker pair: ${startMarker} / ${endMarker}`);
  }
  return `${html.slice(0, start)}${startMarker}\n${content}\n${endMarker}${html.slice(end + endMarker.length)}`;
}

export function injectRootLandingSeo(html: string): string {
  let out = html;
  out = replaceBlock(out, '<!-- SEO_HREFLANG_START -->', '<!-- SEO_HREFLANG_END -->', renderHreflangTags());
  out = replaceBlock(out, '<!-- SEO_JSONLD_START -->', '<!-- SEO_JSONLD_END -->', renderJsonLd('en'));
  out = replaceBlock(out, '<!-- SEO_GUIDE_START -->', '<!-- SEO_GUIDE_END -->', renderSeoSectionHtml('en'));
  return out;
}

export function renderLocalizedLandingHtml(builtRootHtml: string, locale: LocaleTag): string {
  if (locale === 'en') return builtRootHtml;
  const seo = LANDING_SEO[locale];
  const flow = FLOW_STRINGS[locale];
  const share = SHARE_STRINGS[locale];
  const canonical = localeCanonicalUrl(locale);

  let html = builtRootHtml;
  // Document language + static-locale marker so Googlebot does not revert copy to English.
  html = html.replace(
    /<html\s+lang="[^"]*">/i,
    `<html lang="${locale}" data-static-locale="${locale}">`,
  );

  // Title, description, canonical, OG/Twitter tags.
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*">/i,
    `<meta name="description" content="${escapeHtml(seo.description)}">`,
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*">/i,
    `<link rel="canonical" href="${canonical}">`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*">/i,
    `<meta property="og:title" content="${escapeHtml(seo.ogTitle)}">`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*">/i,
    `<meta property="og:description" content="${escapeHtml(seo.ogDescription)}">`,
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*">/i,
    `<meta property="og:url" content="${canonical}">`,
  );
  if (/<meta\s+property="og:locale"/i.test(html)) {
    html = html.replace(
      /<meta\s+property="og:locale"\s+content="[^"]*">/i,
      `<meta property="og:locale" content="${seo.ogLocale}">`,
    );
  } else {
    html = html.replace(
      /<meta\s+property="og:type"\s+content="website">/i,
      `<meta property="og:type" content="website">\n  <meta property="og:locale" content="${seo.ogLocale}">`,
    );
  }
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*">/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt)}">`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*">/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.ogTitle)}">`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*">/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.ogDescription)}">`,
  );
  html = html.replace(
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*">/i,
    `<meta name="twitter:image:alt" content="${escapeHtml(seo.imageAlt)}">`,
  );

  // Replace JSON-LD & SEO guide blocks.
  html = replaceBlock(html, '<!-- SEO_HREFLANG_START -->', '<!-- SEO_HREFLANG_END -->', renderHreflangTags());
  html = replaceBlock(html, '<!-- SEO_JSONLD_START -->', '<!-- SEO_JSONLD_END -->', renderJsonLd(locale));
  html = replaceBlock(html, '<!-- SEO_GUIDE_START -->', '<!-- SEO_GUIDE_END -->', renderSeoSectionHtml(locale));

  // Rewrite root-relative ./ asset references to ../ for subdirectory locale pages.
  html = html
    .replaceAll('href="./manifest.webmanifest"', 'href="../manifest.webmanifest"')
    .replaceAll('href="./icon.svg"', 'href="../icon.svg"')
    .replaceAll('src="./icon.svg"', 'src="../icon.svg"')
    .replaceAll('poster="./demo-mahlerlab.webp"', 'poster="../demo-mahlerlab.webp"');

  // Localize static data-flow text content and aria-label attributes.
  html = html.replace(
    /(<[a-z0-9-]+\b[^>]*\bdata-flow="([a-zA-Z0-9]+)"[^>]*>)([\s\S]*?)(<\/[a-z0-9-]+>)/g,
    (full, open: string, key: string, _inner: string, close: string) => {
      const value = (flow as Readonly<Record<string, string>>)[key];
      if (value === undefined) return full;
      return `${open}${escapeHtml(value)}${close}`;
    },
  );
  html = html.replace(
    /(<[a-z0-9-]+\b[^>]*\bdata-flow-aria="([a-zA-Z0-9]+)"[^>]*\baria-label=")([^"]*)(")/g,
    (full, prefix: string, key: string, _old: string, suffix: string) => {
      const value = (flow as Readonly<Record<string, string>>)[key];
      if (value === undefined) return full;
      return `${prefix}${escapeHtml(value)}${suffix}`;
    },
  );
  html = html.replace(
    /(<aside\b[^>]*\baria-label=")([^"]*)("[^>]*\bdata-flow-aria=")([a-zA-Z0-9]+)(")/g,
    (full, prefix: string, _old: string, mid: string, key: string, suffix: string) => {
      const value = (flow as Readonly<Record<string, string>>)[key];
      if (value === undefined) return full;
      return `${prefix}${escapeHtml(value)}${mid}${key}${suffix}`;
    },
  );

  // Localize select label, default option, share button, input aria-labels, and privacy link.
  html = html.replace(
    /<select id="landing-language" aria-label="[^"]*"><option value="en">English<\/option><\/select>/,
    `<select id="landing-language" aria-label="${escapeHtml(flow.language)}"><option value="${locale}" selected>${escapeHtml(LANGUAGE_NAMES[locale])}</option></select>`,
  );
  html = html.replace(
    /<button id="share-app" type="button">[^<]*<\/button>/,
    `<button id="share-app" type="button">${escapeHtml(share.button)}</button>`,
  );
  html = html.replace(
    /<input id="in-app-url" class="in-app-url" type="text" readonly hidden aria-label="[^"]*">/,
    `<input id="in-app-url" class="in-app-url" type="text" readonly hidden aria-label="${escapeHtml(share.manualInputLabel)}">`,
  );
  html = html.replace(
    /<input id="share-url" type="text" readonly hidden aria-label="[^"]*">/,
    `<input id="share-url" type="text" readonly hidden aria-label="${escapeHtml(share.manualInputLabel)}">`,
  );
  html = html.replace(
    /href="https:\/\/github\.com\/mahlernim\/google-timeline-visualizer\/blob\/main\/docs\/privacy-web[^"]*\.md"/,
    `href="${webPrivacyPolicyUrl(locale)}"`,
  );

  return html;
}

export function renderSitemapXml(): string {
  const alternates = LOCALES.map(
    (tag) => `    <xhtml:link rel="alternate" hreflang="${tag}" href="${escapeXml(localeCanonicalUrl(tag))}"/>`,
  );
  alternates.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(SITE_URL)}"/>`);
  const alternateBlock = alternates.join('\n');

  const landingEntries = LOCALES.map(
    (tag) => `  <url>
    <loc>${escapeXml(localeCanonicalUrl(tag))}</loc>
${alternateBlock}
    <priority>${tag === 'en' ? '1.0' : '0.9'}</priority>
  </url>`,
  );
  const appEntry = `  <url>
    <loc>${escapeXml(APP_URL)}</loc>
    <priority>0.8</priority>
  </url>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${landingEntries.join('\n')}
${appEntry}
${renderGuideSitemapEntries()}
</urlset>
`;
}
