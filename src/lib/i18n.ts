export type LanguageCode = "en" | "fa" | "de";

export interface LanguageMeta {
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
  dir: "ltr" | "rtl";
}

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: "en", nativeLabel: "English", englishLabel: "English", dir: "ltr" },
  { code: "fa", nativeLabel: "فارسی", englishLabel: "Farsi", dir: "rtl" },
  { code: "de", nativeLabel: "Deutsch", englishLabel: "German", dir: "ltr" },
] as const;

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === "fa";
}

export function applyLanguageToDocument(lang: LanguageCode): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtlLanguage(lang) ? "rtl" : "ltr";
}

export interface TranslationStrings {
  // Navigation
  navLibrary: string;
  navAssistant: string;
  navNotes: string;
  navTasks: string;
  navKaelovun: string;
  navEngines: string;
  navTools: string;
  navSettings: string;
  navAbout: string;

  // Tool tabs
  toolDuplicates: string;
  toolIntegrity: string;
  toolFonts: string;
  toolAutomation: string;

  // Sidebar groups & vault
  filterSidebarPlaceholder: string;
  vaultHeading: string;
  allAssets: string;
  favorites: string;
  recycleBin: string;
  libraries: string;
  collections: string;
  projects: string;
  savedSearches: string;
  tags: string;
  showAll: string;
  showFewer: string;
  hideSidebar: string;
  showSidebar: string;
  switchToLight: string;
  switchToDark: string;
  newCollectionPlaceholder: string;
  newProjectPlaceholder: string;
  smartBadge: string;

  // Top bar & footer
  stacks: string;
  searchAssetsPlaceholder: string;
  packagesCount: string;
  basket: string;
  clear: string;
  undo: string;
  redo: string;
  commandPaletteTitle: string;
  aboutTooltip: string;

  // Pagination
  paginationPerPage: string;
  paginationPage: string;
  paginationOf: string;
  paginationFirst: string;
  paginationPrev: string;
  paginationNext: string;
  paginationLast: string;
  paginationAssets: string;
  paginationNotes: string;
  paginationTasks: string;
  paginationPackages: string;
  paginationFonts: string;

  // Library view
  sortNewest: string;
  sortName: string;
  sortSize: string;
  sortRating: string;
  selectAll: string;
  saveSearch: string;
  stackMatch: string;
  stackVersions: string;
  dismiss: string;
  clearFilters: string;
  emptyTrashTitle: string;
  emptyTrashDesc: string;
  emptyLibraryTitle: string;
  emptyLibraryDesc: string;
  selectedCount: string;
  tagButton: string;
  tagPlaceholder: string;
  prefixPlaceholder: string;
  templatePlaceholder: string;
  renameButton: string;
  stackButton: string;
  filesWord: string;
  dropToStack: string;
  insideMatch: string;
  sameCrc: string;
  visualPct: string;
  colName: string;
  colFolder: string;
  colFormat: string;
  colSize: string;
  colIntegrity: string;
  colTags: string;
  ctxQuickLook: string;
  ctxArchiveContents: string;
  ctxConvert7z: string;
  ctxConvertSmallest: string;
  ctxVerifyIntegrity: string;
  ctxRegeneratePreview: string;
  ctxFindSimilar: string;
  ctxToggleBasket: string;
  ctxCompareVersion: string;
  ctxSetCover: string;
  ctxUnstackVersion: string;
  ctxRestore: string;
  ctxTrash: string;

  // Inspector
  inspectorTitle: string;
  inspectorEmpty: string;
  specFormat: string;
  specSize: string;
  specFiles: string;
  specIntegrity: string;
  specLicense: string;
  specFonts: string;
  specModified: string;
  entriesWord: string;
  embeddedWord: string;
  noneWord: string;
  moreInfo: string;
  convertSmallest: string;
  compareWith: string;
  openArchive: string;
  openAllArchives: string;
  openAllStackArchives: string;
  altsWord: string;
  versionStack: string;
  versionStackHint: string;
  customStackTitlePlaceholder: string;
  slideLabelPlaceholder: string;
  linkVersionOption: string;
  coverWord: string;
  slideWord: string;
  licenseAndFonts: string;
  commercialAttr: string;
  embeddedFontsLabel: string;
  palette: string;
  similar: string;
  addTagPlaceholder: string;
  addButton: string;
  collectionsAndProjects: string;
  notesLabel: string;
  linksAndHistory: string;
  moveToTrash: string;
  restoreFromTrash: string;
  quickFiles: string;
  quickVerify: string;

  // Settings & Shortcuts Editor
  settingsTitle: string;
  settingsSubtitle: string;
  exportJson: string;
  resetWorkspace: string;
  startupHeading: string;
  startupHint: string;
  startupRunAtStartup: string;
  startupRunAtStartupInTray: string;
  startupCloseToTray: string;
  startupMutualNote: string;
  startupDesktopOnly: string;
  languageHeading: string;
  languageHint: string;
  directionLabel: string;
  appearanceHeading: string;
  macosLight: string;
  macosDark: string;
  colorThemesHeading: string;
  filterAll: string;
  filterDark: string;
  filterLight: string;
  activeLabel: string;
  libraryFoldersHeading: string;
  allowedLabel: string;
  libraryLabelPlaceholder: string;
  libraryPathPlaceholder: string;
  addLibrary: string;
  libraryScan: string;
  libraryScanAll: string;
  libraryScanning: string;
  libraryEdit: string;
  libraryDelete: string;
  librarySave: string;
  libraryCancel: string;
  libraryBrowse: string;
  libraryPickFolderTitle: string;
  libraryDeleteConfirm: string;
  libraryNeverScanned: string;
  libraryLastScanned: string;
  libraryScanHint: string;
  libraryNoFolders: string;
  aboutEvoury: string;
  languageChangedToast: string;
  desktopSidecarHeading: string;
  desktopSidecarDesc: string;
  shortcutsEditorHeading: string;
  shortcutsEditorHint: string;
  shortcutsResetDefaults: string;
  shortcutsRecording: string;
  shortcutsClickToRebind: string;
  shortcutsConflictPrefix: string;

  // About & Shortcuts modal
  aboutTitle: string;
  aboutVersion: string;
  aboutDone: string;
  aboutCoreApp: string;
  aboutPipeline: string;
  aboutMcp: string;
  aboutCli: string;
  aboutLicense: string;
  shortcutsTitle: string;
  shortcutsGroupNav: string;
  shortcutsGroupTriage: string;
  shortcutsGroupViewer: string;
  shortcutsGroupCuration: string;
  shortcutsGroupKaelovun: string;
  shortcutsGroupGeneral: string;
  shortcutMoveAssets: string;
  shortcutQuickLook: string;
  shortcutFavorite: string;
  shortcutRate: string;
  shortcutStackSlide: string;
  shortcutCompare: string;
  shortcutTrash: string;
  shortcutUndo: string;
  shortcutRedo: string;
  shortcutDismiss: string;
  shortcutConfirm: string;
  shortcutCustomHint: string;

  // AI Assistant
  assistantTitle: string;
  assistantNewChat: string;
  assistantThreads: string;
  assistantNoThreads: string;
  assistantClearChat: string;
  assistantDeleteChat: string;
  assistantRenameChat: string;
  assistantSettings: string;
  assistantHideSettings: string;
  assistantEmptyTitle: string;
  assistantEmptyDesc: string;
  assistantPlaceholder: string;
  assistantSend: string;
  assistantStop: string;
  assistantProvider: string;
  assistantGroupLocal: string;
  assistantGroupCloud: string;
  assistantGroupCustom: string;
  assistantProtocol: string;
  assistantBaseUrl: string;
  assistantModel: string;
  assistantApiKey: string;
  assistantApiKeyPlaceholder: string;
  assistantYou: string;
  assistantToolOutput: string;
  assistantRememberKey: string;
  assistantRememberKeyNote: string;
  assistantTemperature: string;
  assistantTopP: string;
  assistantMaxTokens: string;
  assistantSystemPrompt: string;
  assistantToolsHeading: string;
  assistantEnableTools: string;
  assistantMaxToolSteps: string;
  assistantRequireConfirm: string;
  assistantBudgetHeading: string;
  assistantSessionBudget: string;
  assistantInputCost: string;
  assistantOutputCost: string;
  assistantSpent: string;
  assistantTokens: string;
  assistantBudgetExceeded: string;
  assistantApproveTool: string;
  assistantDenyTool: string;
  assistantToolPending: string;
  assistantToolDone: string;
  assistantToolDenied: string;
  assistantToolError: string;
  assistantCopy: string;
  assistantCopied: string;
  assistantRetry: string;
  assistantStarterStats: string;
  assistantStarterDupes: string;
  assistantStarterFonts: string;
  assistantStarterPlan: string;
  assistantLocalHint: string;
  assistantCloudHint: string;

  // Notes
  notesSearchPlaceholder: string;
  notesNew: string;
  notesUntitled: string;
  notesEmptyPreview: string;
  notesNoMatch: string;
  notesEmptyEditor: string;
  notesCatAll: string;
  notesCatGeneral: string;
  notesCatBrief: string;
  notesCatDirection: string;
  notesCatLicense: string;
  notesNoAsset: string;
  notesNoProject: string;
  notesOpenAsset: string;
  notesUpdated: string;
  notesTitlePlaceholder: string;
  notesBodyPlaceholder: string;

  // Tasks
  tasksTitle: string;
  tasksSubtitle: string;
  tasksOpen: string;
  tasksDone: string;
  tasksAll: string;
  tasksNewPlaceholder: string;
  tasksPriorityHigh: string;
  tasksPriorityNormal: string;
  tasksPriorityLow: string;
  tasksLinkAsset: string;
  tasksLinkProject: string;
  tasksClearCompleted: string;
  tasksEmpty: string;
  tasksDuePrefix: string;

  // Kaelovun
  kaelovunSubtitle: string;
  kaelovunHealth: string;
  kaelovunDryRun: string;
  kaelovunVerify: string;
  kaelovunStandalone: string;
  kaelovunPipeline: string;
  kaelovunCancel: string;
  kaelovunProcessed: string;
  kaelovunFailed: string;
  kaelovunSkipped: string;
  kaelovunWarnings: string;
  kaelovunInboxTitle: string;
  kaelovunAutoWatch: string;
  kaelovunDropTitle: string;
  kaelovunBrowse: string;
  kaelovunBrowseFolder: string;
  kaelovunProcessNext: string;
  kaelovunProcessAll: string;
  kaelovunColFile: string;
  kaelovunColType: string;
  kaelovunColSize: string;
  kaelovunColStatus: string;
  kaelovunColAction: string;
  kaelovunInboxEmpty: string;
  kaelovunIngest: string;
  kaelovunProfileTitle: string;
  kaelovunEngine: string;
  kaelovunTargetFormat: string;
  kaelovunCompression: string;
  kaelovunVerification: string;
  kaelovunWriteSidecar: string;
  kaelovunInteractiveNaming: string;
  kaelovunReachability: string;
  kaelovunReady: string;
  kaelovunStandby: string;
  kaelovunEventLog: string;
  kaelovunNoEvents: string;
  kaelovunPause: string;
  kaelovunResume: string;
  kaelovunQueuePaused: string;
  kaelovunResumeFailed: string;
  kaelovunConvertArchives: string;
  kaelovunSettingsReset: string;
  kaelovunSettingsBasic: string;
  kaelovunSettingsAdvanced: string;
  kaelovunSolid: string;
  kaelovunSolidSolid: string;
  kaelovunSolidType: string;
  kaelovunSolidOff: string;
  kaelovunDictMb: string;
  kaelovunRecoveryPct: string;
  kaelovunThreads: string;
  kaelovunStorePrecompressed: string;
  kaelovunTestArchive: string;
  kaelovunExportPreviews: string;
  kaelovunMaxExtractGb: string;
  kaelovunMaxRatio: string;
  kaelovunRatioFloorMb: string;
  kaelovunMaxFiles: string;
  kaelovunSevenzipPath: string;
  kaelovunSevenzipPlaceholder: string;
  kaelovunWorkspacePath: string;
  kaelovunWorkspacePlaceholder: string;
  kaelovunAfterConvert: string;
  kaelovunAfterKeep: string;
  kaelovunAfterRecycle: string;
  kaelovunNamingMode: string;
  kaelovunNamingManual: string;
  kaelovunNamingAutomation: string;
  kaelovunKeepOriginal: string;
  kaelovunNoCleanup: string;
  kaelovunNoCleanupHint: string;
  kaelovunRevealNone: string;
  kaelovunResumeNone: string;
  kaelovunReportsTitle: string;
  kaelovunNoReports: string;
  kaelovunReportCopy: string;
  kaelovunReportCopyLatest: string;
  kaelovunRevealArchive: string;
  kaelovunClearReports: string;
  kaelovunCopyFailed: string;

  // Convert Archives dialog
  convertTitle: string;
  convertSubtitle: string;
  convertInputsLabel: string;
  convertAddFiles: string;
  convertAddFolder: string;
  convertClear: string;
  convertRemove: string;
  convertEmpty: string;
  convertTarget: string;
  convertLevel: string;
  convertOriginal: string;
  convertOutputDir: string;
  convertOutputDirPlaceholder: string;
  convertPassword: string;
  convertOnlyIfSmaller: string;
  convertRecursive: string;
  convertParanoid: string;
  convertPreview: string;
  convertRun: string;
  convertStop: string;
  convertClose: string;
  convertRecycleWarning: string;
  convertRecycleConfirm: string;
  convertRecycleCancel: string;
  convertNoInputs: string;
  convertResults: string;
  convertNoResults: string;
  convertScanSettingsHint: string;

  // Duplicates
  dupsSubtitle: string;
  dupsUndoLast: string;
  dupsAll: string;
  dupsExact: string;
  dupsOverlap: string;
  dupsShared: string;
  dupsKeep: string;
  dupsPrefer7z: string;
  dupsSmallest: string;
  dupsNewest: string;
  dupsMergeMeta: string;
  dupsReclaimable: string;
  dupsEmpty: string;
  dupsKeepAndRecycle: string;
  dupsInspect: string;
  dupsNoTags: string;
  dupsStars: string;

  // Health
  healthTitle: string;
  healthSubtitle: string;
  healthRunSweep: string;
  healthVerified: string;
  healthFlagged: string;
  healthMissingSidecar: string;
  healthSplitSets: string;
  healthScheduleTitle: string;
  healthScheduleDesc: string;
  healthManual: string;
  health24h: string;
  healthWeekly: string;
  healthMonthly: string;
  healthColPackage: string;
  healthColStatus: string;
  healthColSidecar: string;
  healthColSize: string;
  healthColLastVerified: string;
  healthColActions: string;
  healthPresent: string;
  healthMissing: string;
  healthNever: string;
  healthBuildSidecar: string;

  // Fonts & Licenses
  fontsTitle: string;
  fontsSubtitle: string;
  fontsCommercialOk: string;
  fontsMissingLicense: string;
  fontsUniqueEmbedded: string;
  fontsAuditHeading: string;
  fontsInventoryHeading: string;
  fontsColPackage: string;
  fontsColTier: string;
  fontsColFile: string;
  fontsColSummary: string;
  fontsColFontFile: string;
  fontsColFamily: string;
  fontsColFormat: string;
  fontsColSize: string;
  fontsColPackages: string;
  fontsNoneDetected: string;

  // Automation
  autoTitle: string;
  autoSubtitle: string;
  autoTabPipelines: string;
  autoTabMacros: string;
  autoTabTemplates: string;
  autoTabPlugins: string;
  autoTabWorkstations: string;
  autoTabActivity: string;
  autoMacroName: string;
  autoStepAction: string;
  autoParameter: string;
  autoSaveMacro: string;
  autoRun: string;
  autoApplySelected: string;
  autoEnabled: string;
  autoDisabled: string;
  autoWorkstationPresets: string;
  autoApply: string;

  // Command Palette
  cmdPlaceholder: string;
  cmdEmpty: string;
  cmdGroupNav: string;
  cmdGroupEngines: string;
  cmdGroupActions: string;
  cmdGroupSearch: string;

  // Naming Modal
  namingTitle: string;
  namingPaused: string;
  namingFinalName: string;
  namingEntries: string;
  namingCancel: string;
  namingSkip: string;
  namingUseDefaultsRest: string;
  namingConfirm: string;
  namingHistoryHint: string;

  // Asset Viewers & Compare
  viewerPreview: string;
  viewerNoPreview: string;
  viewerArchive: string;
  viewerContactSheet: string;
  viewerModel3d: string;
  viewerFont: string;
  viewerCode: string;
  viewerVerify: string;
  viewerConvert: string;
  viewerContents: string;
  viewerFilterEntries: string;
  viewerPeek: string;
  viewerExtract: string;
  viewerClosePeek: string;
  viewerCompare: string;
  viewerSplitSlider: string;
  viewerSideBySide: string;
  viewerDiffOverlay: string;
  viewerWireframe: string;
  viewerShaded: string;
  viewerReset: string;
  viewerLoadFont: string;
  viewerCloseViewer: string;
  viewerPrevPackage: string;
  viewerNextPackage: string;
  viewerCloseCompare: string;
  viewerSplitSliderPos: string;
  viewerFontPreviewLabel: string;
  viewerLoadedFontFace: string;
  viewerColPath: string;
  viewerColCategory: string;
  viewerColSize: string;
  viewerColCrc32: string;
  viewerColAction: string;

  // Engine Hints (Command Palette & Shared)
  engineHintLookForge: string;
  engineHintTypeVault: string;
  engineHintOrbitRender: string;
  engineHintRightsGuard: string;
  engineHintShipPack: string;
  engineHintMindIndex: string;
  enginesAriaLabel: string;

  // LookForge
  lookforgeSubtitle: string;
  lookforgeLoadLut: string;
  lookforgeContactSheet: string;
  lookforgeSelectAsset: string;
  lookforgeLutStrength: string;
  lookforgePresetsHeading: string;
  lookforgeCustomPrefix: string;
  lookforgeLutLoaded: string;
  lookforgePaletteHeading: string;
  lookforgeSafeCmyk: string;
  lookforgeGamutChromaWarn: string;
  lookforgeGamutTacWarn: string;
  lookforgeLutInvalid: string;
  lookforgeLutToastLoaded: string;
  lookforgeSheetDownloaded: string;
  lookforgePresetNeutralName: string;
  lookforgePresetNeutralDesc: string;
  lookforgePresetWarmName: string;
  lookforgePresetWarmDesc: string;
  lookforgePresetCoolName: string;
  lookforgePresetCoolDesc: string;
  lookforgePresetMatteName: string;
  lookforgePresetMatteDesc: string;

  // TypeVault
  typevaultSubtitle: string;
  typevaultInspectBtn: string;
  typevaultParseError: string;
  typevaultParsedToast: string;
  typevaultTablesLabel: string;
  typevaultVariableFont: string;
  typevaultAxesSuffix: string;
  typevaultYes: string;
  typevaultStatic: string;
  typevaultKerning: string;
  typevaultPresent: string;
  typevaultNotDetected: string;
  typevaultScripts: string;
  typevaultTablesPrefix: string;
  typevaultEmbeddedHeading: string;
  typevaultActiveScope: string;
  typevaultScopeAria: string;
  typevaultColFont: string;
  typevaultColFormat: string;
  typevaultColSize: string;
  typevaultColLicense: string;
  typevaultColActivation: string;
  typevaultPacksSuffix: string;
  typevaultActiveInProject: string;
  typevaultActivate: string;
  typevaultConflictBlocked: string;
  typevaultConflictWarn: string;
  typevaultConflictOk: string;

  // OrbitRender
  orbitSubtitle: string;
  orbitLoadObj: string;
  orbitSnapshotBtn: string;
  orbitSnapshotSaved: string;
  orbitShaded: string;
  orbitWireframe: string;
  orbitPause: string;
  orbitSpin: string;
  orbitYaw: string;
  orbitTilt: string;
  orbitVertices: string;
  orbitFaces: string;
  orbitNormals: string;
  orbitUvs: string;
  orbitBounds: string;
  orbitMissingMtl: string;
  orbitDesktopHint: string;

  // RightsGuard
  rightsSubtitle: string;
  rightsExportHtmlBtn: string;
  rightsExportHtmlToast: string;
  rightsExportJsonToast: string;
  rightsProjectScope: string;
  rightsScopeAria: string;
  rightsFullVault: string;
  rightsSignedBy: string;
  rightsSignerAria: string;
  rightsCommercialSuffix: string;
  rightsReviewSuffix: string;
  rightsBlockedSuffix: string;
  rightsLastHash: string;
  rightsColPackage: string;
  rightsColTier: string;
  rightsColLicenseDoc: string;
  rightsColFonts: string;
  rightsColNote: string;
  rightsNone: string;
  rightsTierCommercial: string;
  rightsTierAttribution: string;
  rightsTierPersonal: string;
  rightsTierMissing: string;
  rightsTierUnknown: string;
  rightsStatusCleared: string;
  rightsStatusReview: string;
  rightsStatusBlocked: string;
  rightsSignerDefault: string;
  rightsNoteCommercial: string;
  rightsNoteAttribution: string;
  rightsNotePersonal: string;
  rightsNoteMissing: string;
  rightsNoteUnknown: string;

  // ShipPack
  shipSubtitle: string;
  shipExportGallery: string;
  shipSumsToast: string;
  shipGalleryToast: string;
  shipBundleName: string;
  shipBundleNameAria: string;
  shipSource: string;
  shipSourceAria: string;
  shipProjectBasket: string;
  shipFullVault: string;
  shipPackagesUnit: string;
  shipFontsUnit: string;
  shipEmptyBasket: string;
  shipLayoutPreview: string;
  shipWebGalleryHint: string;
  shipRemove: string;
  shipChecksumHeading: string;

  // MindIndex
  mindSubtitle: string;
  mindPlaceholder: string;
  mindSearchAria: string;
  mindEmpty: string;
  mindMatchPct: string;
  mindOpen: string;
  mindMatchedPrefix: string;

  // Shortcut action labels
  sc_cmd_palette: string;
  sc_focus_search: string;
  sc_open_library: string;
  sc_open_assistant: string;
  sc_open_notes: string;
  sc_open_tasks: string;
  sc_open_kaelovun: string;
  sc_open_engines: string;
  sc_open_tools: string;
  sc_open_settings: string;
  sc_open_shortcuts: string;
  sc_toggle_sidebar: string;
  sc_toggle_inspector: string;
  sc_open_about: string;
  sc_page_next: string;
  sc_page_prev: string;
  sc_quick_look: string;
  sc_compare_versions: string;
  sc_open_archive: string;
  sc_open_stack_archives: string;
  sc_slide_prev: string;
  sc_slide_next: string;
  sc_toggle_favorite: string;
  sc_trash_selected: string;
  sc_undo: string;
  sc_redo: string;
  sc_redo_alt: string;

  // Palette color names
  colorSlate: string;
  colorCharcoal: string;
  colorTeal: string;
  colorTerracotta: string;
  colorBrass: string;
  colorTravertine: string;

  // Aria labels & tooltips
  ariaPrimaryNav: string;
  ariaFilterSidebar: string;
  ariaClearSidebarFilter: string;
  ariaAddCollection: string;
  ariaAddProject: string;
  ariaViewMode: string;
  ariaGridView: string;
  ariaListView: string;
  ariaStackVersions: string;
  ariaToolsTabs: string;
  ariaSearchLibrary: string;
  ariaClearSearch: string;
  ariaOpenCmdPalette: string;
  ariaToggleInspector: string;
  ariaCloseInspector: string;
  ariaBrowseContents: string;
  ariaVerifyIntegrity: string;
  ariaRegeneratePreview: string;
  ariaAddFavorite: string;
  ariaRemoveFavorite: string;
  ariaRating: string;
  ariaSetCover: string;
  ariaUnstackVersion: string;
  ariaLinkVersion: string;
  ariaAssetNotes: string;
  ariaColorFilter: string;
  ariaClearSimilar: string;
  ariaSortAssets: string;
  ariaThumbSize: string;
  ariaClearSelection: string;
  ariaCloseAbout: string;

  // Kaelovun dropdown options & extra strings
  kaelovunEngineAdobe: string;
  kaelovunEngineAffinity: string;
  kaelovunLevelBest: string;
  kaelovunLevelNormal: string;
  kaelovunLevelFast: string;
  kaelovunVerifyParanoid: string;
  kaelovunVerifyStandard: string;
  kaelovunLaunchNotice: string;
  kaelovunAddedInbox: string;

  // Assistant protocols & About license
  assistantProtocolOpenAI: string;
  assistantProtocolAnthropic: string;
  aboutLicenseName: string;

  // Common toasts
  toastSettingsExported: string;
  toastClearedBasket: string;
  toastExtracted: string;
  toastRated: string;
  toastRatingCleared: string;
  toastStars: string;
  toastAddedTag: string;
  toastRenamed: string;
  toastApplied: string;
  toastMovedTrash: string;
  toastRestored: string;
  toastUndid: string;
  toastRedid: string;
  toastStacked: string;
  toastUnstacked: string;
  toastStackedMany: string;
  toastDeletedNote: string;
  toastTaskAdded: string;
  toastClearedTasks: string;
  toastCreatedCollection: string;
  toastCreatedProject: string;
  toastSavedSearch: string;
  toastLinkedAssets: string;
  toastRegisteredLibrary: string;
  toastScannedLibrary: string;
  toastLibraryUpdated: string;
  toastLibraryRemoved: string;
  toastLibraryScanFailed: string;
  toastScanDesktopOnly: string;
  toastLibraryDuplicate: string;
  toastSelectAssetFirst: string;
  toastRecordedMacro: string;
  toastHealthComplete: string;
  toastDryRunReady: string;
  toastVerifiedCount: string;
  toastConverted: string;
  toastRegeneratedPreview: string;
  toastNoPreviewFound: string;
  toastNoInboxItems: string;
  toastInboxPathMissing: string;
  toastIngested: string;
  toastCancellingJob: string;
  toastSettingsReset: string;
  toastConvertPreviewDone: string;
  toastResumeDone: string;
  toastWorkspaceReset: string;
  toastShortcutUpdated: string;
  toastOpenArchiveDesktopOnly: string;
  toastOpenArchiveFailed: string;

  // Version linking combobox
  linkVersionSearchPlaceholder: string;
  linkVersionNoMatches: string;

  // Color palette extraction & indexing
  extractPalette: string;
  extractPaletteHint: string;
  paletteExtracting: string;
  paletteEmptyHint: string;
  toastPaletteExtracted: string;
  toastNoPalettesFound: string;
  paletteIndexHeading: string;
  paletteIndexHint: string;
  extractAllPalettesAutomatically: string;
  extractAllPalettesAutomaticallyHint: string;
  extractAllPalettesNow: string;
  extractMissingPalettes: string;

  // Expanded color search
  colorSearchTitle: string;
  colorSearchHint: string;
  colorPresetsLabel: string;
  colorCustomLabel: string;
  colorHexPlaceholder: string;
  colorToleranceLabel: string;
  colorToleranceExact: string;
  colorToleranceClose: string;
  colorToleranceBroad: string;
  colorLibraryColors: string;
  ariaOpenColorSearch: string;
  ariaCloseColorSearch: string;

  // OrbitRender model loading
  orbitLoaded: string;
  orbitParseFailed: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    navLibrary: "Library",
    navAssistant: "Assistant",
    navNotes: "Notes",
    navTasks: "Tasks",
    navKaelovun: "Kaelovun",
    navEngines: "Engines",
    navTools: "Tools",
    navSettings: "Settings",
    navAbout: "About",

    toolDuplicates: "Duplicates",
    toolIntegrity: "Integrity",
    toolFonts: "Fonts",
    toolAutomation: "Automation",

    filterSidebarPlaceholder: "Filter sidebar...",
    vaultHeading: "Vault",
    allAssets: "All Assets",
    favorites: "Favorites",
    recycleBin: "Recycle Bin",
    libraries: "Libraries",
    collections: "Collections",
    projects: "Projects",
    savedSearches: "Saved Searches",
    tags: "Tags",
    showAll: "Show all",
    showFewer: "Show fewer",
    hideSidebar: "Hide sidebar",
    showSidebar: "Show sidebar",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    newCollectionPlaceholder: "Collection name",
    newProjectPlaceholder: "Project name",
    smartBadge: "smart",

    stacks: "Stacks",
    searchAssetsPlaceholder: "Search assets...",
    packagesCount: "packages",
    basket: "Basket",
    clear: "Clear",
    undo: "Undo",
    redo: "Redo",
    commandPaletteTitle: "Command palette",
    aboutTooltip: "About Evoury v2.0.0",

    paginationPerPage: "Per page",
    paginationPage: "Page",
    paginationOf: "of",
    paginationFirst: "First page",
    paginationPrev: "Previous page",
    paginationNext: "Next page",
    paginationLast: "Last page",
    paginationAssets: "items",
    paginationNotes: "notes",
    paginationTasks: "tasks",
    paginationPackages: "packages",
    paginationFonts: "fonts",

    sortNewest: "Newest",
    sortName: "Name",
    sortSize: "Size",
    sortRating: "Rating",
    selectAll: "Select all",
    saveSearch: "Save search",
    stackMatch: "Stack match",
    stackVersions: "Stack versions",
    dismiss: "Dismiss",
    clearFilters: "Clear filters",
    emptyTrashTitle: "Recycle Bin is empty",
    emptyTrashDesc: "Deleted packages appear here until you restore them.",
    emptyLibraryTitle: "No matching packages",
    emptyLibraryDesc: "Adjust your search query or clear the active color filter.",
    selectedCount: "selected",
    tagButton: "Tag",
    tagPlaceholder: "Tag...",
    prefixPlaceholder: "Prefix...",
    templatePlaceholder: "Template...",
    renameButton: "Rename",
    stackButton: "Stack",
    filesWord: "files",
    dropToStack: "Drop to stack versions",
    insideMatch: "Inside",
    sameCrc: "same CRC",
    visualPct: "visual",
    colName: "Name",
    colFolder: "Folder",
    colFormat: "Format",
    colSize: "Size",
    colIntegrity: "Integrity",
    colTags: "Tags",
    ctxQuickLook: "Quick Look",
    ctxArchiveContents: "Archive Contents",
    ctxConvert7z: "Convert to 7z",
    ctxConvertSmallest: "Convert to Smallest",
    ctxVerifyIntegrity: "Verify Integrity",
    ctxRegeneratePreview: "Regenerate Preview",
    ctxFindSimilar: "Find Visually Similar",
    ctxToggleBasket: "Toggle Project Basket",
    ctxCompareVersion: "Compare Version",
    ctxSetCover: "Set as Stack Cover",
    ctxUnstackVersion: "Unstack This Version",
    ctxRestore: "Restore from Recycle Bin",
    ctxTrash: "Move to Recycle Bin",

    inspectorTitle: "Inspector",
    inspectorEmpty: "Select a package to inspect details, versions, and actions.",
    specFormat: "Format",
    specSize: "Size",
    specFiles: "Files",
    specIntegrity: "Integrity",
    specLicense: "License",
    specFonts: "Fonts",
    specModified: "Modified",
    entriesWord: "entries",
    embeddedWord: "embedded",
    noneWord: "None",
    moreInfo: "More Info...",
    convertSmallest: "Convert smallest",
    compareWith: "Compare with",
    openArchive: "Open Archive",
    openAllArchives: "Open All",
    openAllStackArchives: "Open All Stack Archives",
    altsWord: "alts",
    versionStack: "Version Stack",
    versionStackHint: "Drag another card onto this one or link one below.",
    customStackTitlePlaceholder: "Custom stack title...",
    slideLabelPlaceholder: "Label (e.g. Client Pick)...",
    linkVersionOption: "Link version to this card...",
    coverWord: "Cover",
    slideWord: "Slide",
    licenseAndFonts: "License & Fonts",
    commercialAttr: "Commercial (attr.)",
    embeddedFontsLabel: "Embedded fonts",
    palette: "Palette",
    similar: "Similar",
    addTagPlaceholder: "Add tag...",
    addButton: "Add",
    collectionsAndProjects: "Collections & Projects",
    notesLabel: "Notes",
    linksAndHistory: "Links & History",
    moveToTrash: "Move to Recycle Bin",
    restoreFromTrash: "Restore from Recycle Bin",
    quickFiles: "Files",
    quickVerify: "Verify",

    settingsTitle: "Settings",
    settingsSubtitle: "Language, appearance, keyboard shortcuts, themes, and library scope.",
    exportJson: "Export JSON",
    resetWorkspace: "Reset workspace",
    startupHeading: "Startup & System Tray",
    startupHint: "Choose one startup mode or neither. Close to tray works independently.",
    startupRunAtStartup: "Run at startup",
    startupRunAtStartupInTray: "Run at startup in tray",
    startupCloseToTray: "Close to tray",
    startupMutualNote: "Only one of the two startup options can be active.",
    startupDesktopOnly: "These options take effect in the desktop app.",
    languageHeading: "Language",
    languageHint: "Switch interface language. Farsi enables right-to-left layout.",
    directionLabel: "Direction",
    appearanceHeading: "Appearance",
    macosLight: "macOS Light",
    macosDark: "macOS Dark",
    colorThemesHeading: "Color Themes",
    filterAll: "All",
    filterDark: "Dark",
    filterLight: "Light",
    activeLabel: "Active",
    libraryFoldersHeading: "Library Folders & Scope",
    allowedLabel: "Allowed",
    libraryLabelPlaceholder: "Library label",
    libraryPathPlaceholder: "Path (e.g. F:/StockVault)",
    addLibrary: "Add library",
    libraryScan: "Scan",
    libraryScanAll: "Scan all",
    libraryScanning: "Scanning...",
    libraryEdit: "Edit",
    libraryDelete: "Delete",
    librarySave: "Save",
    libraryCancel: "Cancel",
    libraryBrowse: "Browse...",
    libraryPickFolderTitle: "Select library folder",
    libraryDeleteConfirm: "Delete this library and its cataloged items?",
    libraryNeverScanned: "Never scanned",
    libraryLastScanned: "Last scan:",
    libraryScanHint: "Scanning catalogs supported creative files and reads .kaelovun.json sidecars. Files inside _Inbox are skipped.",
    libraryNoFolders: "No library folders registered yet.",
    aboutEvoury: "About Evoury",
    languageChangedToast: "Language set to English",
    desktopSidecarHeading: "Desktop sidecar config (src-tauri/tauri.conf.json)",
    desktopSidecarDesc: "assetScope narrowed to registered libraries only, write_sidecar enabled by default, and SQLite FTS5 migration v003_fts_and_integrity.rs packaged.",
    shortcutsEditorHeading: "Keyboard Shortcuts",
    shortcutsEditorHint: "Click any shortcut badge and press a new key combination. Changes apply immediately.",
    shortcutsResetDefaults: "Reset defaults",
    shortcutsRecording: "Press keys...",
    shortcutsClickToRebind: "Click to change",
    shortcutsConflictPrefix: "Conflicts with",

    aboutTitle: "About Evoury",
    aboutVersion: "Version",
    aboutDone: "Done",
    aboutCoreApp: "Core App",
    aboutPipeline: "Pipeline",
    aboutMcp: "MCP",
    aboutCli: "CLI",
    aboutLicense: "License",
    shortcutsTitle: "Keyboard Shortcuts",
    shortcutsGroupNav: "Navigation",
    shortcutsGroupTriage: "Library Triage",
    shortcutsGroupViewer: "Viewer",
    shortcutsGroupCuration: "Curation",
    shortcutsGroupKaelovun: "Kaelovun",
    shortcutsGroupGeneral: "General",
    shortcutMoveAssets: "Move between assets",
    shortcutQuickLook: "Quick look preview",
    shortcutFavorite: "Toggle favorite",
    shortcutRate: "Rate selected package",
    shortcutStackSlide: "Previous / next slide in stack",
    shortcutCompare: "Compare stacked versions",
    shortcutTrash: "Move selection to Recycle Bin",
    shortcutUndo: "Undo last action",
    shortcutRedo: "Redo last undone action",
    shortcutDismiss: "Dismiss panel, sheet, or menu",
    shortcutConfirm: "Confirm input or command",
    shortcutCustomHint: "Customize any shortcut inside Settings.",

    assistantTitle: "AI Assistant",
    assistantNewChat: "New Chat",
    assistantThreads: "Conversations",
    assistantNoThreads: "No conversations yet.",
    assistantClearChat: "Clear",
    assistantDeleteChat: "Delete conversation",
    assistantRenameChat: "Rename conversation",
    assistantSettings: "Model & API",
    assistantHideSettings: "Hide settings",
    assistantEmptyTitle: "Evoury AI Assistant",
    assistantEmptyDesc: "Connect local models (Ollama, LM Studio, vLLM, Atomic Chat) or cloud APIs (OpenAI, Claude, Gemini, Grok, DeepSeek, OpenRouter) with full MCP tool access.",
    assistantPlaceholder: "Ask about assets, licenses, duplicates, notes, or tasks...",
    assistantSend: "Send",
    assistantStop: "Stop",
    assistantProvider: "Provider",
    assistantGroupLocal: "Local Servers",
    assistantGroupCloud: "Cloud APIs",
    assistantGroupCustom: "Custom",
    assistantProtocol: "Protocol",
    assistantBaseUrl: "Base URL",
    assistantModel: "Model",
    assistantApiKey: "API Key",
    assistantApiKeyPlaceholder: "Optional for local or env key",
    assistantYou: "You",
    assistantToolOutput: "Output",
    assistantRememberKey: "Remember key in this browser",
    assistantRememberKeyNote: "Off by default (session memory only). Never stored in source or sent to other hosts.",
    assistantTemperature: "Temperature",
    assistantTopP: "Top P",
    assistantMaxTokens: "Max Tokens",
    assistantSystemPrompt: "System Prompt",
    assistantToolsHeading: "MCP Tool Calling",
    assistantEnableTools: "Enable 18 Evoury MCP tools",
    assistantMaxToolSteps: "Max tool steps",
    assistantRequireConfirm: "Confirm mutating tools before running",
    assistantBudgetHeading: "Token & Cost Budget",
    assistantSessionBudget: "Session cap (USD)",
    assistantInputCost: "Input $/1M tokens",
    assistantOutputCost: "Output $/1M tokens",
    assistantSpent: "Spent",
    assistantTokens: "Tokens",
    assistantBudgetExceeded: "Session budget cap reached. Raise the limit in Model & API settings to continue.",
    assistantApproveTool: "Approve",
    assistantDenyTool: "Deny",
    assistantToolPending: "Awaiting approval",
    assistantToolDone: "Completed",
    assistantToolDenied: "Denied",
    assistantToolError: "Failed",
    assistantCopy: "Copy",
    assistantCopied: "Copied",
    assistantRetry: "Retry",
    assistantStarterStats: "Summarize library storage and integrity",
    assistantStarterDupes: "Find duplicate packages and wasted space",
    assistantStarterFonts: "Search for archives containing Roboto.ttf",
    assistantStarterPlan: "Run a Kaelovun dry-run plan",
    assistantLocalHint: "Calls your loopback endpoint directly from the browser or desktop client.",
    assistantCloudHint: "Routed through Evoury backend HTTPS proxy with host allowlist.",

    notesSearchPlaceholder: "Search notes...",
    notesNew: "New note",
    notesUntitled: "Untitled note",
    notesEmptyPreview: "Empty note",
    notesNoMatch: "No notes match this filter.",
    notesEmptyEditor: "Select a note or create one to get started.",
    notesCatAll: "All",
    notesCatGeneral: "General",
    notesCatBrief: "Brief",
    notesCatDirection: "Direction",
    notesCatLicense: "License",
    notesNoAsset: "No linked asset",
    notesNoProject: "No linked project",
    notesOpenAsset: "Open asset",
    notesUpdated: "Updated",
    notesTitlePlaceholder: "Title",
    notesBodyPlaceholder: "Write creative briefs, client feedback, print specs, or license reminders...",

    tasksTitle: "Tasks",
    tasksSubtitle: "Archive repairs, license checks, and delivery follow-ups.",
    tasksOpen: "open",
    tasksDone: "done",
    tasksAll: "all",
    tasksNewPlaceholder: "New task...",
    tasksPriorityHigh: "High priority",
    tasksPriorityNormal: "Normal priority",
    tasksPriorityLow: "Low priority",
    tasksLinkAsset: "Link asset",
    tasksLinkProject: "Link project",
    tasksClearCompleted: "Clear completed",
    tasksEmpty: "No tasks in this view.",
    tasksDuePrefix: "Due",

    kaelovunSubtitle: "Ingest queue, dry-run planning, verification, and sidecar manifests.",
    kaelovunHealth: "Health",
    kaelovunDryRun: "Dry-Run",
    kaelovunVerify: "Verify",
    kaelovunStandalone: "Standalone",
    kaelovunPipeline: "Pipeline",
    kaelovunCancel: "Cancel",
    kaelovunProcessed: "Processed",
    kaelovunFailed: "Failed",
    kaelovunSkipped: "Skipped",
    kaelovunWarnings: "Warnings",
    kaelovunInboxTitle: "_Inbox Queue",
    kaelovunAutoWatch: "Auto-watch _Inbox",
    kaelovunDropTitle: "Drop files or folders (subfolders included) to scan and process",
    kaelovunBrowse: "Browse files",
    kaelovunBrowseFolder: "Scan folder",
    kaelovunProcessNext: "Process next",
    kaelovunProcessAll: "Process all",
    kaelovunColFile: "File",
    kaelovunColType: "Type",
    kaelovunColSize: "Size",
    kaelovunColStatus: "Status",
    kaelovunColAction: "Action",
    kaelovunInboxEmpty: "_Inbox is empty.",
    kaelovunIngest: "Ingest",
    kaelovunProfileTitle: "Archive Profile",
    kaelovunEngine: "Engine",
    kaelovunTargetFormat: "Target format",
    kaelovunCompression: "Compression",
    kaelovunVerification: "Verification",
    kaelovunWriteSidecar: "Write .kaelovun.json sidecar",
    kaelovunInteractiveNaming: "Interactive naming modal",
    kaelovunReachability: "Engine Reachability",
    kaelovunReady: "Ready",
    kaelovunStandby: "Standby",
    kaelovunEventLog: "Event log (kaelovun-cli --json)",
    kaelovunNoEvents: "No events yet.",
    kaelovunPause: "Pause queue",
    kaelovunResume: "Resume queue",
    kaelovunQueuePaused: "Queue paused after the current archive",
    kaelovunResumeFailed: "Resume failed",
    kaelovunConvertArchives: "Convert archives",
    kaelovunSettingsReset: "Reset settings",
    kaelovunSettingsBasic: "Archive profile",
    kaelovunSettingsAdvanced: "Compression, safety, and tools",
    kaelovunSolid: "Solid mode",
    kaelovunSolidSolid: "Solid",
    kaelovunSolidType: "Group by type",
    kaelovunSolidOff: "Off",
    kaelovunDictMb: "Dictionary (MB)",
    kaelovunRecoveryPct: "Recovery record (%)",
    kaelovunThreads: "Threads (0 = auto)",
    kaelovunStorePrecompressed: "Store already-compressed files",
    kaelovunTestArchive: "Test archive after creation",
    kaelovunExportPreviews: "Export previews and thumbnails",
    kaelovunMaxExtractGb: "Extraction limit (GB)",
    kaelovunMaxRatio: "Max unpack ratio",
    kaelovunRatioFloorMb: "Ratio floor (MB)",
    kaelovunMaxFiles: "Max files per archive",
    kaelovunSevenzipPath: "7-Zip path",
    kaelovunSevenzipPlaceholder: "Leave blank to auto-detect",
    kaelovunWorkspacePath: "Workspace folder",
    kaelovunWorkspacePlaceholder: "Leave blank for the system temp folder",
    kaelovunAfterConvert: "After conversion",
    kaelovunAfterKeep: "Keep original",
    kaelovunAfterRecycle: "Send original to Recycle Bin",
    kaelovunNamingMode: "Naming mode",
    kaelovunNamingManual: "Manual",
    kaelovunNamingAutomation: "Automation",
    kaelovunKeepOriginal: "Keep original after conversion",
    kaelovunNoCleanup: "Keep temporary workspace files",
    kaelovunNoCleanupHint: "Debug option: leaves extracted temp files in place for inspection.",
    kaelovunRevealNone: "No archive to reveal yet.",
    kaelovunResumeNone: "No incomplete jobs from last session",
    kaelovunReportsTitle: "Archive Reports",
    kaelovunNoReports: "No archive reports yet.",
    kaelovunReportCopy: "Copy",
    kaelovunReportCopyLatest: "Copy latest report",
    kaelovunRevealArchive: "Reveal archive",
    kaelovunClearReports: "Clear",
    kaelovunCopyFailed: "Could not copy the report to the clipboard.",

    convertTitle: "Convert Archives",
    convertSubtitle: "Convert archives or folders using the target, compression, and original handling from Archive settings.",
    convertInputsLabel: "Archives and folders to convert",
    convertAddFiles: "Add archives",
    convertAddFolder: "Add folder",
    convertClear: "Clear list",
    convertRemove: "Remove",
    convertEmpty: "No archives or folders added yet. Drop them here or use the buttons.",
    convertTarget: "Target format",
    convertLevel: "Compression",
    convertOriginal: "Original files",
    convertOutputDir: "Output folder",
    convertOutputDirPlaceholder: "Leave blank to write beside each archive",
    convertPassword: "Password",
    convertOnlyIfSmaller: "Only keep conversion when smaller",
    convertRecursive: "Include subfolders",
    convertParanoid: "Paranoid verification",
    convertPreview: "Preview",
    convertRun: "Convert",
    convertStop: "Stop",
    convertClose: "Close",
    convertRecycleWarning: "The original files will be sent to the Recycle Bin after a successful conversion.",
    convertRecycleConfirm: "Confirm and convert",
    convertRecycleCancel: "Back",
    convertNoInputs: "Add at least one archive or folder.",
    convertResults: "Results",
    convertNoResults: "No conversion results yet.",
    convertScanSettingsHint: "Target, level, and original handling are read from Archive settings.",

    dupsSubtitle: "Exact copies, overlapping packages, and shared embedded files.",
    dupsUndoLast: "Undo last resolve",
    dupsAll: "All",
    dupsExact: "Exact",
    dupsOverlap: "Overlapping",
    dupsShared: "Shared",
    dupsKeep: "Keep",
    dupsPrefer7z: "Prefer 7z",
    dupsSmallest: "Smallest",
    dupsNewest: "Newest",
    dupsMergeMeta: "Merge metadata",
    dupsReclaimable: "Reclaimable",
    dupsEmpty: "No duplicate groups detected for this filter.",
    dupsKeepAndRecycle: "Keep & Recycle",
    dupsInspect: "Inspect",
    dupsNoTags: "no tags",
    dupsStars: "stars",

    healthTitle: "Library Health & Integrity",
    healthSubtitle: "Scheduled bit-rot sweeps using kaelovun-cli --verify-only, split-volume tracking, and sidecar checks.",
    healthRunSweep: "Run Integrity Sweep",
    healthVerified: "Verified Archives",
    healthFlagged: "Flagged / Unverified",
    healthMissingSidecar: "Missing Sidecar",
    healthSplitSets: "Split Volume Sets",
    healthScheduleTitle: "Idle bit-rot verification schedule",
    healthScheduleDesc: "Runs CRC32 verification when Evoury is idle and records last_verified_at per archive.",
    healthManual: "Manual only",
    health24h: "Every 24 hours",
    healthWeekly: "Weekly",
    healthMonthly: "Monthly",
    healthColPackage: "Package",
    healthColStatus: "Status",
    healthColSidecar: "Sidecar",
    healthColSize: "Size",
    healthColLastVerified: "Last Verified",
    healthColActions: "Actions",
    healthPresent: "Present",
    healthMissing: "Missing",
    healthNever: "Never",
    healthBuildSidecar: "Build sidecar",

    fontsTitle: "Fonts & License Intelligence",
    fontsSubtitle: "Aggregated from Kaelovun LICENSE_DOC classifications and embedded font files across your library.",
    fontsCommercialOk: "Commercial OK",
    fontsMissingLicense: "Missing License Warning",
    fontsUniqueEmbedded: "Unique Embedded Fonts",
    fontsAuditHeading: "Package License Audit",
    fontsInventoryHeading: "Library-Wide Embedded Fonts",
    fontsColPackage: "Package",
    fontsColTier: "Tier",
    fontsColFile: "License File",
    fontsColSummary: "Summary",
    fontsColFontFile: "Font File",
    fontsColFamily: "Family",
    fontsColFormat: "Format",
    fontsColSize: "Size",
    fontsColPackages: "Packages",
    fontsNoneDetected: "None detected",

    autoTitle: "Automation, Plugins & Workstations",
    autoSubtitle: "Wired controls for Evoury pipelines, macros, metadata templates, plugin registry, workstation presets, shortcuts, and activity log.",
    autoTabPipelines: "Pipelines",
    autoTabMacros: "Macros",
    autoTabTemplates: "Templates",
    autoTabPlugins: "Plugins",
    autoTabWorkstations: "Workstations & Keys",
    autoTabActivity: "Activity Log",
    autoMacroName: "Macro name",
    autoStepAction: "Step action",
    autoParameter: "Parameter",
    autoSaveMacro: "Save Macro",
    autoRun: "Run",
    autoApplySelected: "Apply to selected",
    autoEnabled: "Enabled",
    autoDisabled: "Disabled",
    autoWorkstationPresets: "Workstation Presets",
    autoApply: "Apply",

    cmdPlaceholder: "Search commands, engines, or assets...",
    cmdEmpty: "No matching commands.",
    cmdGroupNav: "Navigation",
    cmdGroupEngines: "Engines",
    cmdGroupActions: "Actions",
    cmdGroupSearch: "Quick Search",

    namingTitle: "Name package before archiving",
    namingPaused: "Paused on",
    namingFinalName: "Final archive name",
    namingEntries: "Classified entries",
    namingCancel: "Cancel",
    namingSkip: "Skip for later",
    namingUseDefaultsRest: "Use defaults for remaining",
    namingConfirm: "Confirm & archive",
    namingHistoryHint: "Up and Down recall saved names. Tab completes a prefix.",

    viewerPreview: "Preview",
    viewerNoPreview: "No Preview Available",
    viewerArchive: "Archive",
    viewerContactSheet: "Contact Sheet",
    viewerModel3d: "3D Mesh",
    viewerFont: "Font Specimen",
    viewerCode: "Code / License",
    viewerVerify: "Verify",
    viewerConvert: "Convert Smallest",
    viewerContents: "Contents",
    viewerFilterEntries: "Filter archive entries...",
    viewerPeek: "Peek",
    viewerExtract: "Extract",
    viewerClosePeek: "Close peek",
    viewerCompare: "Compare",
    viewerSplitSlider: "Split Slider",
    viewerSideBySide: "Side-by-Side",
    viewerDiffOverlay: "Diff Overlay",
    viewerWireframe: "Wireframe",
    viewerShaded: "Shaded",
    viewerReset: "Reset",
    viewerLoadFont: "Load TTF/OTF/WOFF2",
    viewerCloseViewer: "Close viewer",
    viewerPrevPackage: "Previous package",
    viewerNextPackage: "Next package",
    viewerCloseCompare: "Close compare",
    viewerSplitSliderPos: "Split slider position",
    viewerFontPreviewLabel: "Font specimen preview text",
    viewerLoadedFontFace: "Loaded live font from",
    viewerColPath: "Path",
    viewerColCategory: "Category",
    viewerColSize: "Size",
    viewerColCrc32: "CRC32",
    viewerColAction: "Action",

    engineHintLookForge: "Color & .cube LUTs",
    engineHintTypeVault: "Font foundry",
    engineHintOrbitRender: "3D turntables",
    engineHintRightsGuard: "Clearance matrix",
    engineHintShipPack: "Delivery bundle",
    engineHintMindIndex: "Semantic search",
    enginesAriaLabel: "Peer engines",

    lookforgeSubtitle: "3D .cube LUT grading, perceptual palette extraction, CMYK gamut checks, and PNG contact sheets.",
    lookforgeLoadLut: "Load .cube LUT",
    lookforgeContactSheet: "Contact Sheet",
    lookforgeSelectAsset: "Select asset for LookForge",
    lookforgeLutStrength: "LUT Strength",
    lookforgePresetsHeading: "3D LUT Presets",
    lookforgeCustomPrefix: "Custom",
    lookforgeLutLoaded: "3D LUT loaded",
    lookforgePaletteHeading: "Perceptual Palette & CMYK Gamut",
    lookforgeSafeCmyk: "Safe CMYK press coverage",
    lookforgeGamutChromaWarn: "High-chroma RGB tone may shift dull in coated CMYK print.",
    lookforgeGamutTacWarn: "Total ink coverage exceeds 300% TAC limit.",
    lookforgeLutInvalid: "Invalid .cube 3D LUT file",
    lookforgeLutToastLoaded: "Loaded LUT",
    lookforgeSheetDownloaded: "Downloaded LookForge contact sheet PNG",
    lookforgePresetNeutralName: "Studio Neutral",
    lookforgePresetNeutralDesc: "Identity 3D LUT (no color shift)",
    lookforgePresetWarmName: "Warm Editorial Film",
    lookforgePresetWarmDesc: "Soft ivory highlights, warm midtones, lifted shadow blacks",
    lookforgePresetCoolName: "Cool Architectural Slate",
    lookforgePresetCoolDesc: "Muted saturation with crisp steel-blue shadows",
    lookforgePresetMatteName: "Print Matte 2383",
    lookforgePresetMatteDesc: "Classic print-emulation matte roll-off with gentle teal shadows",

    typevaultSubtitle: "OpenType/Variable font table inspection, per-project activation toggles, and license checks.",
    typevaultInspectBtn: "Inspect TTF / OTF",
    typevaultParseError: "Could not parse SFNT font header",
    typevaultParsedToast: "Parsed",
    typevaultTablesLabel: "SFNT tables",
    typevaultVariableFont: "Variable Font",
    typevaultAxesSuffix: "axes",
    typevaultYes: "Yes",
    typevaultStatic: "Static",
    typevaultKerning: "Kerning / GPOS",
    typevaultPresent: "Present",
    typevaultNotDetected: "Not detected",
    typevaultScripts: "Script Coverage",
    typevaultTablesPrefix: "Tables",
    typevaultEmbeddedHeading: "Embedded Library Fonts",
    typevaultActiveScope: "Active set for project:",
    typevaultScopeAria: "Project font activation scope",
    typevaultColFont: "Font",
    typevaultColFormat: "Format",
    typevaultColSize: "Size",
    typevaultColLicense: "License Status",
    typevaultColActivation: "Project Activation",
    typevaultPacksSuffix: "pack(s)",
    typevaultActiveInProject: "Active in project",
    typevaultActivate: "Activate",
    typevaultConflictBlocked: "Bundled inside a Personal-Only package, requires commercial upgrade.",
    typevaultConflictWarn: "At least one package embedding this font has no verified license document.",
    typevaultConflictOk: "Commercial / OFL clearance confirmed across all referencing packages.",

    orbitSubtitle: "Interactive .OBJ, .glTF, and .GLB turntable, wireframe inspection, material checks, and PNG snapshots.",
    orbitLoadObj: "Load .OBJ / .glTF / .GLB",
    orbitSnapshotBtn: "Snapshot PNG",
    orbitSnapshotSaved: "Saved OrbitRender PNG snapshot",
    orbitShaded: "Shaded",
    orbitWireframe: "Wireframe",
    orbitPause: "Pause turntable",
    orbitSpin: "Spin 360°",
    orbitYaw: "Yaw",
    orbitTilt: "Tilt",
    orbitVertices: "Vertices",
    orbitFaces: "Faces",
    orbitNormals: "Normals",
    orbitUvs: "UV Coords",
    orbitBounds: "Bounds",
    orbitMissingMtl: "Material names referenced without an attached .mtl texture library.",
    orbitDesktopHint: "Desktop sidecar extends this view to headless Blender renders for .glb, .fbx, and .blend archives.",

    rightsSubtitle: "Project license clearance matrix and SHA-256 manifest export (HTML/PDF or JSON).",
    rightsExportHtmlBtn: "Signed Manifest (PDF/HTML)",
    rightsExportHtmlToast: "Exported signed manifest HTML (Print to Save as PDF)",
    rightsExportJsonToast: "Exported signed JSON clearance matrix",
    rightsProjectScope: "Project scope",
    rightsScopeAria: "Clearance scope",
    rightsFullVault: "Full Vault",
    rightsSignedBy: "Signed by",
    rightsSignerAria: "Manifest signer name",
    rightsCommercialSuffix: "commercial",
    rightsReviewSuffix: "review",
    rightsBlockedSuffix: "blocked",
    rightsLastHash: "Last export SHA-256",
    rightsColPackage: "Package",
    rightsColTier: "Tier",
    rightsColLicenseDoc: "License Doc",
    rightsColFonts: "Fonts",
    rightsColNote: "Clearance Note",
    rightsNone: "None",
    rightsTierCommercial: "Commercial",
    rightsTierAttribution: "Attribution",
    rightsTierPersonal: "Personal",
    rightsTierMissing: "Missing",
    rightsTierUnknown: "Unknown",
    rightsStatusCleared: "Cleared",
    rightsStatusReview: "Review",
    rightsStatusBlocked: "Blocked",
    rightsSignerDefault: "Studio Lead",
    rightsNoteCommercial: "Cleared for commercial use",
    rightsNoteAttribution: "Include author credit in client deliverables",
    rightsNotePersonal: "Blocked for client delivery; upgrade license",
    rightsNoteMissing: "Attach LICENSE/EULA document before handoff",
    rightsNoteUnknown: "Manual legal review recommended",

    shipSubtitle: "Delivery bundle layout, organized fonts, web gallery HTML, and SHA-256 checksums.",
    shipExportGallery: "Export Delivery Gallery",
    shipSumsToast: "Downloaded SHA256SUMS.txt",
    shipGalleryToast: "Downloaded client web gallery HTML",
    shipBundleName: "Bundle name",
    shipBundleNameAria: "Delivery bundle name",
    shipSource: "Source",
    shipSourceAria: "Delivery source",
    shipProjectBasket: "Project Basket",
    shipFullVault: "Full Vault",
    shipPackagesUnit: "packages",
    shipFontsUnit: "fonts",
    shipEmptyBasket: "Your basket is empty. Pick a project above or toggle assets into your basket.",
    shipLayoutPreview: "Folder Layout Preview",
    shipWebGalleryHint: "(web gallery)",
    shipRemove: "Remove",
    shipChecksumHeading: "Real SHA-256 Checksum Manifest",

    mindSubtitle: "Offline search across dominant colors, tags, notes, and archive contents.",
    mindPlaceholder: "Describe what you are looking for (e.g. minimal terracotta packaging in soft daylight)...",
    mindSearchAria: "Semantic visual search query",
    mindEmpty: "No matching concepts yet. Try combining color words (terracotta, cream, charcoal, brass) with subject terms (packaging, poster, lamp, texture).",
    mindMatchPct: "match",
    mindOpen: "Open",
    mindMatchedPrefix: "Matched",

    sc_cmd_palette: "Open Command Palette",
    sc_focus_search: "Focus Archive Search",
    sc_open_library: "Go to Library",
    sc_open_assistant: "Go to AI Assistant",
    sc_open_notes: "Go to Notes",
    sc_open_tasks: "Go to Tasks",
    sc_open_kaelovun: "Open Kaelovun Pipeline",
    sc_open_engines: "Go to Engines",
    sc_open_tools: "Go to Tools",
    sc_open_settings: "Open Settings",
    sc_open_shortcuts: "Show Keyboard Shortcuts",
    sc_toggle_sidebar: "Toggle Sidebar",
    sc_toggle_inspector: "Toggle Inspector",
    sc_open_about: "About Evoury",
    sc_page_next: "Next Page",
    sc_page_prev: "Previous Page",
    sc_quick_look: "Quick Preview / Viewer",
    sc_compare_versions: "Compare Stacked Versions",
    sc_open_archive: "Open Archive in Default App",
    sc_open_stack_archives: "Open All Stack Archives",
    sc_slide_prev: "Previous Stack Slide",
    sc_slide_next: "Next Stack Slide",
    sc_toggle_favorite: "Toggle Favorite",
    sc_trash_selected: "Move to Recycle Bin",
    sc_undo: "Undo Last Action",
    sc_redo: "Redo Last Action",
    sc_redo_alt: "Redo (Alternate)",

    colorSlate: "Slate",
    colorCharcoal: "Charcoal",
    colorTeal: "Teal",
    colorTerracotta: "Terracotta",
    colorBrass: "Brass",
    colorTravertine: "Travertine",

    ariaPrimaryNav: "Primary",
    ariaFilterSidebar: "Filter libraries, projects, and tags",
    ariaClearSidebarFilter: "Clear sidebar filter",
    ariaAddCollection: "Add collection",
    ariaAddProject: "Add project",
    ariaViewMode: "View mode",
    ariaGridView: "Grid view",
    ariaListView: "List view",
    ariaStackVersions: "Stack versions",
    ariaToolsTabs: "Tools",
    ariaSearchLibrary: "Search library and archive contents",
    ariaClearSearch: "Clear search",
    ariaOpenCmdPalette: "Open command palette",
    ariaToggleInspector: "Toggle inspector",
    ariaCloseInspector: "Close inspector",
    ariaBrowseContents: "Browse archive contents",
    ariaVerifyIntegrity: "Verify archive integrity",
    ariaRegeneratePreview: "Regenerate preview",
    ariaAddFavorite: "Add to favorites",
    ariaRemoveFavorite: "Remove from favorites",
    ariaRating: "Rating",
    ariaSetCover: "Set as cover slide",
    ariaUnstackVersion: "Unstack version",
    ariaLinkVersion: "Link another asset as a version",
    ariaAssetNotes: "Asset notes",
    ariaColorFilter: "Color filter",
    ariaClearSimilar: "Clear visual similarity filter",
    ariaSortAssets: "Sort assets",
    ariaThumbSize: "Grid thumbnail size",
    ariaClearSelection: "Clear selection",
    ariaCloseAbout: "Close about dialog",

    kaelovunEngineAdobe: "Adobe (COM + JSX)",
    kaelovunEngineAffinity: "Affinity (MCP)",
    kaelovunLevelBest: "Best",
    kaelovunLevelNormal: "Normal",
    kaelovunLevelFast: "Fast",
    kaelovunVerifyParanoid: "Paranoid (CRC32)",
    kaelovunVerifyStandard: "Standard",
    kaelovunLaunchNotice: "On desktop Tauri, this launches standalone Kaelovun.exe.",
    kaelovunAddedInbox: "Added to _Inbox",

    assistantProtocolOpenAI: "OpenAI-compatible",
    assistantProtocolAnthropic: "Anthropic Messages",
    aboutLicenseName: "PolyForm Non-Commercial v1.0.0",

    toastSettingsExported: "Exported Evoury and Kaelovun settings JSON",
    toastClearedBasket: "Cleared project basket",
    toastExtracted: "Extracted",
    toastRated: "Rated",
    toastRatingCleared: "cleared",
    toastStars: "stars",
    toastAddedTag: "Added tag",
    toastRenamed: "Renamed",
    toastApplied: "Applied",
    toastMovedTrash: "Moved to Recycle Bin (Undo available)",
    toastRestored: "Restored",
    toastUndid: "Undid",
    toastRedid: "Redid",
    toastStacked: "Stacked",
    toastUnstacked: "Unstacked",
    toastStackedMany: "Stacked versions into one card",
    toastDeletedNote: "Deleted note",
    toastTaskAdded: "Task added",
    toastClearedTasks: "Cleared completed tasks",
    toastCreatedCollection: "Created collection",
    toastCreatedProject: "Created project",
    toastSavedSearch: "Saved search",
    toastLinkedAssets: "Linked assets",
    toastRegisteredLibrary: "Registered library",
    toastScannedLibrary: "Library scan complete",
    toastLibraryUpdated: "Library updated",
    toastLibraryRemoved: "Library removed",
    toastLibraryScanFailed: "Library scan failed",
    toastScanDesktopOnly: "Folder scanning is only available in the desktop app",
    toastLibraryDuplicate: "A library with this folder is already registered",
    toastSelectAssetFirst: "Select at least one asset first",
    toastRecordedMacro: "Recorded macro",
    toastHealthComplete: "Kaelovun engine health check complete",
    toastDryRunReady: "Dry-run plan ready. No files changed.",
    toastVerifiedCount: "Verified",
    toastConverted: "Converted",
    toastRegeneratedPreview: "Preview refreshed",
    toastNoPreviewFound: "No preview found",
    toastNoInboxItems: "No queued items in _Inbox",
    toastInboxPathMissing: "No local file path for this _Inbox item. Drop the file into a watched _Inbox folder first.",
    toastIngested: "Ingested",
    toastCancellingJob: "Cancelling Kaelovun job...",
    toastSettingsReset: "Kaelovun archive settings reset to defaults",
    toastConvertPreviewDone: "Conversion preview ready",
    toastResumeDone: "Resumed incomplete Kaelovun jobs",
    toastWorkspaceReset: "Workspace reset. Library and local data cleared.",
    toastShortcutUpdated: "Shortcut updated",
    toastOpenArchiveDesktopOnly: "Opening archives in the default app is only available in the desktop app",
    toastOpenArchiveFailed: "Could not open archive",

    linkVersionSearchPlaceholder: "Search assets to link as a version...",
    linkVersionNoMatches: "No matching assets",

    extractPalette: "Extract Palette",
    extractPaletteHint: "Re-extract dominant colors and visual hash from the thumbnail",
    paletteExtracting: "Extracting palettes...",
    paletteEmptyHint: "No palette yet. Extract it from the thumbnail or enable automatic extraction in Settings.",
    toastPaletteExtracted: "Color palettes extracted",
    toastNoPalettesFound: "No previews available to extract palettes from",
    paletteIndexHeading: "Color Palettes and Visual Indexing",
    paletteIndexHint: "Dominant colors and visual fingerprints power color search, similar asset suggestions, and version detection.",
    extractAllPalettesAutomatically: "Extract all color palettes automatically",
    extractAllPalettesAutomaticallyHint: "Keep every asset indexed in the background, including existing library items and newly scanned files. Palettes are saved with each asset.",
    extractAllPalettesNow: "Extract Missing Palettes",
    extractMissingPalettes: "Extract missing",

    colorSearchTitle: "Color Search",
    colorSearchHint: "Tip: combine with search using color:#A66544 or color:#A66544~30 for a custom Delta-E tolerance.",
    colorPresetsLabel: "Preset colors",
    colorCustomLabel: "Custom color",
    colorHexPlaceholder: "#A66544",
    colorToleranceLabel: "Match tolerance",
    colorToleranceExact: "Exact",
    colorToleranceClose: "Close",
    colorToleranceBroad: "Broad",
    colorLibraryColors: "Colors in library",
    ariaOpenColorSearch: "Open color search",
    ariaCloseColorSearch: "Close color search",

    orbitLoaded: "Model loaded",
    orbitParseFailed: "Unsupported or empty 3D model file",
  },
  fa: {
    navLibrary: "کتابخانه",
    navAssistant: "دستیار هوش مصنوعی",
    navNotes: "یادداشت‌ها",
    navTasks: "کارها",
    navKaelovun: "کائلوون",
    navEngines: "موتورها",
    navTools: "ابزارها",
    navSettings: "تنظیمات",
    navAbout: "درباره",

    toolDuplicates: "تکراری‌ها",
    toolIntegrity: "سلامت فایل",
    toolFonts: "فونت‌ها",
    toolAutomation: "خودکارسازی",

    filterSidebarPlaceholder: "فیلتر نوار کناری...",
    vaultHeading: "مخزن",
    allAssets: "همه فایل‌ها",
    favorites: "علاقه‌مندی‌ها",
    recycleBin: "سطل بازیافت",
    libraries: "کتابخانه‌ها",
    collections: "مجموعه‌ها",
    projects: "پروژه‌ها",
    savedSearches: "جستجوهای ذخیره‌شده",
    tags: "برچسب‌ها",
    showAll: "نمایش همه",
    showFewer: "نمایش کمتر",
    hideSidebar: "بستن نوار کناری",
    showSidebar: "نمایش نوار کناری",
    switchToLight: "تغییر به حالت روشن",
    switchToDark: "تغییر به حالت تیره",
    newCollectionPlaceholder: "نام مجموعه",
    newProjectPlaceholder: "نام پروژه",
    smartBadge: "هوشمند",

    stacks: "پشته‌ها",
    searchAssetsPlaceholder: "جستجوی دارایی‌ها...",
    packagesCount: "بسته",
    basket: "سبد",
    clear: "پاک کردن",
    undo: "واگرد",
    redo: "از نو",
    commandPaletteTitle: "جعبه فرمان",
    aboutTooltip: "درباره Evoury v2.0.0",

    paginationPerPage: "در هر صفحه",
    paginationPage: "صفحه",
    paginationOf: "از",
    paginationFirst: "صفحه اول",
    paginationPrev: "صفحه قبلی",
    paginationNext: "صفحه بعدی",
    paginationLast: "صفحه آخر",
    paginationAssets: "مورد",
    paginationNotes: "یادداشت",
    paginationTasks: "کار",
    paginationPackages: "بسته",
    paginationFonts: "فونت",

    sortNewest: "جدیدترین",
    sortName: "نام",
    sortSize: "اندازه",
    sortRating: "امتیاز",
    selectAll: "انتخاب همه",
    saveSearch: "ذخیره جستجو",
    stackMatch: "تطابق نسخه",
    stackVersions: "ادغام نسخه‌ها",
    dismiss: "رد کردن",
    clearFilters: "پاک کردن فیلترها",
    emptyTrashTitle: "سطل بازیافت خالی است",
    emptyTrashDesc: "بسته‌های حذف‌شده تا زمان بازیابی اینجا نمایش داده می‌شوند.",
    emptyLibraryTitle: "بسته‌ای یافت نشد",
    emptyLibraryDesc: "عبارت جستجو را تغییر دهید یا فیلتر رنگ را پاک کنید.",
    selectedCount: "انتخاب شده",
    tagButton: "برچسب",
    tagPlaceholder: "برچسب...",
    prefixPlaceholder: "پیشوند...",
    templatePlaceholder: "قالب...",
    renameButton: "تغییر نام",
    stackButton: "پشته",
    filesWord: "فایل",
    dropToStack: "برای ادغام نسخه‌ها رها کنید",
    insideMatch: "درون فایل",
    sameCrc: "CRC یکسان",
    visualPct: "تشابه بصری",
    colName: "نام",
    colFolder: "پوشه",
    colFormat: "فرمت",
    colSize: "اندازه",
    colIntegrity: "سلامت",
    colTags: "برچسب‌ها",
    ctxQuickLook: "پیش‌نمایش سریع",
    ctxArchiveContents: "محتوای آرشیو",
    ctxConvert7z: "تبدیل به 7z",
    ctxConvertSmallest: "تبدیل به کوچک‌ترین فرمت",
    ctxVerifyIntegrity: "بررسی سلامت",
    ctxRegeneratePreview: "بازسازی پیش‌نمایش",
    ctxFindSimilar: "یافتن نمونه‌های مشابه",
    ctxToggleBasket: "افزودن یا حذف از سبد",
    ctxCompareVersion: "مقایسه نسخه",
    ctxSetCover: "انتخاب به عنوان کاور",
    ctxUnstackVersion: "خارج کردن از پشته",
    ctxRestore: "بازیابی از سطل بازیافت",
    ctxTrash: "انتقال به سطل بازیافت",

    inspectorTitle: "مشخصات",
    inspectorEmpty: "یک بسته را برای مشاهده جزئیات، نسخه‌ها و عملیات انتخاب کنید.",
    specFormat: "فرمت",
    specSize: "اندازه",
    specFiles: "فایل‌ها",
    specIntegrity: "سلامت",
    specLicense: "مجوز",
    specFonts: "فونت‌ها",
    specModified: "ویرایش",
    entriesWord: "مورد",
    embeddedWord: "داخلی",
    noneWord: "ندارد",
    moreInfo: "اطلاعات بیشتر...",
    convertSmallest: "کوچک‌ترین فرمت",
    compareWith: "مقایسه با",
    openArchive: "??? ???? ?????",
    openAllArchives: "??? ???? ???",
    openAllStackArchives: "??? ???? ??? ???????? ????",
    altsWord: "????",
    versionStack: "پشته نسخه‌ها",
    versionStackHint: "کارت دیگری را روی این کارت بکشید یا از پایین پیوند دهید.",
    customStackTitlePlaceholder: "عنوان دلخواه پشته...",
    slideLabelPlaceholder: "برچسب اسلاید (مثلا انتخاب مشتری)...",
    linkVersionOption: "پیوند نسخه به این کارت...",
    coverWord: "کاور",
    slideWord: "اسلاید",
    licenseAndFonts: "مجوز و فونت‌ها",
    commercialAttr: "تجاری (با ذکر منبع)",
    embeddedFontsLabel: "فونت‌های داخلی",
    palette: "پالت رنگ",
    similar: "مشابه",
    addTagPlaceholder: "افزودن برچسب...",
    addButton: "افزودن",
    collectionsAndProjects: "مجموعه‌ها و پروژه‌ها",
    notesLabel: "یادداشت‌ها",
    linksAndHistory: "پیوندها و تاریخچه",
    moveToTrash: "انتقال به سطل بازیافت",
    restoreFromTrash: "بازیابی از سطل بازیافت",
    quickFiles: "فایل‌ها",
    quickVerify: "بررسی",

    settingsTitle: "تنظیمات",
    settingsSubtitle: "زبان، ظاهر، میان‌برهای صفحه‌کلید، تم‌های رنگی و محدوده کتابخانه‌ها.",
    exportJson: "خروجی JSON",
    resetWorkspace: "بازنشانی محیط کاری",
    startupHeading: "راه‌اندازی و سینی سیستم",
    startupHint: "یکی از حالت‌های راه‌اندازی را انتخاب کنید یا هیچ‌کدام. بستن به سینی مستقل است.",
    startupRunAtStartup: "اجرا هنگام شروع ویندوز",
    startupRunAtStartupInTray: "اجرا هنگام شروع در سینی سیستم",
    startupCloseToTray: "بستن به سینی سیستم",
    startupMutualNote: "فقط یکی از دو گزینه راه‌اندازی می‌تواند فعال باشد.",
    startupDesktopOnly: "این گزینه‌ها فقط در نسخه دسکتاپ فعال هستند.",
    languageHeading: "زبان",
    languageHint: "زبان رابط کاربری را تغییر دهید. زبان فارسی چیدمان راست‌به‌چپ را فعال می‌کند.",
    directionLabel: "جهت",
    appearanceHeading: "ظاهر",
    macosLight: "روشن macOS",
    macosDark: "تیره macOS",
    colorThemesHeading: "تم‌های رنگی",
    filterAll: "همه",
    filterDark: "تیره",
    filterLight: "روشن",
    activeLabel: "فعال",
    libraryFoldersHeading: "پوشه‌ها و محدوده کتابخانه",
    allowedLabel: "مجاز",
    libraryLabelPlaceholder: "نام کتابخانه",
    libraryPathPlaceholder: "مسیر (مثلا F:/StockVault)",
    addLibrary: "افزودن کتابخانه",
    libraryScan: "اسکن",
    libraryScanAll: "اسکن همه",
    libraryScanning: "در حال اسکن...",
    libraryEdit: "ویرایش",
    libraryDelete: "حذف",
    librarySave: "ذخیره",
    libraryCancel: "انصراف",
    libraryBrowse: "انتخاب پوشه",
    libraryPickFolderTitle: "انتخاب پوشه کتابخانه",
    libraryDeleteConfirm: "این کتابخانه و موارد فهرست‌شده آن حذف شود؟",
    libraryNeverScanned: "هنوز اسکن نشده",
    libraryLastScanned: "آخرین اسکن:",
    libraryScanHint: "اسکن فایل‌های خلاقانه پشتیبانی‌شده را فهرست می‌کند و فایل‌های کنار .kaelovun.json را می‌خواند. موارد داخل _Inbox نادیده گرفته می‌شوند.",
    libraryNoFolders: "هنوز پوشه کتابخانه‌ای ثبت نشده است.",
    aboutEvoury: "درباره Evoury",
    languageChangedToast: "زبان به فارسی تغییر یافت",
    desktopSidecarHeading: "تنظیمات سایدکار دسکتاپ (src-tauri/tauri.conf.json)",
    desktopSidecarDesc: "محدوده assetScope فقط به پوشه‌های ثبت‌شده محدود است، write_sidecar به‌صورت پیش‌فرض فعال است و مایگریشن SQLite FTS5 بسته‌بندی شده است.",
    shortcutsEditorHeading: "میان‌برهای صفحه‌کلید",
    shortcutsEditorHint: "روی هر میان‌بر کلیک کنید و کلید جدید را فشار دهید. تغییرات بلافاصله اعمال می‌شوند.",
    shortcutsResetDefaults: "بازنشانی پیش‌فرض‌ها",
    shortcutsRecording: "کلیدها را فشار دهید...",
    shortcutsClickToRebind: "برای تغییر کلیک کنید",
    shortcutsConflictPrefix: "تداخل با",

    aboutTitle: "درباره Evoury",
    aboutVersion: "نسخه",
    aboutDone: "تایید",
    aboutCoreApp: "هسته برنامه",
    aboutPipeline: "پایپ‌لاین",
    aboutMcp: "MCP",
    aboutCli: "خط فرمان",
    aboutLicense: "مجوز",
    shortcutsTitle: "میان‌برهای صفحه‌کلید",
    shortcutsGroupNav: "ناوبری",
    shortcutsGroupTriage: "مدیریت کتابخانه",
    shortcutsGroupViewer: "نمایشگر",
    shortcutsGroupCuration: "ویرایش",
    shortcutsGroupKaelovun: "کائلوون",
    shortcutsGroupGeneral: "عمومی",
    shortcutMoveAssets: "جابه‌جایی بین فایل‌ها",
    shortcutQuickLook: "پیش‌نمایش سریع",
    shortcutFavorite: "تغییر وضعیت علاقه‌مندی",
    shortcutRate: "امتیازدهی به بسته انتخاب‌شده",
    shortcutStackSlide: "اسلاید قبلی / بعدی در پشته",
    shortcutCompare: "مقایسه نسخه‌های پشته",
    shortcutTrash: "انتقال انتخاب به سطل بازیافت",
    shortcutUndo: "واگرد آخرین عمل",
    shortcutRedo: "انجام دوباره آخرین عمل",
    shortcutDismiss: "بستن پنجره یا منو",
    shortcutConfirm: "تایید ورودی یا دستور",
    shortcutCustomHint: "همه میان‌برها در بخش تنظیمات قابل تغییر هستند.",

    assistantTitle: "دستیار هوش مصنوعی",
    assistantNewChat: "گفتگوی جدید",
    assistantThreads: "گفتگوها",
    assistantNoThreads: "هنوز گفتگویی ثبت نشده است.",
    assistantClearChat: "پاک کردن",
    assistantDeleteChat: "حذف گفتگو",
    assistantRenameChat: "تغییر نام گفتگو",
    assistantSettings: "مدل و API",
    assistantHideSettings: "بستن تنظیمات",
    assistantEmptyTitle: "دستیار هوش مصنوعی Evoury",
    assistantEmptyDesc: "مدل‌های محلی (Ollama، LM Studio، vLLM، Atomic Chat) یا سرویس‌های ابری (OpenAI، Claude، Gemini، Grok، DeepSeek، OpenRouter) را با دسترسی کامل ابزارهای MCP متصل کنید.",
    assistantPlaceholder: "درباره فایل‌ها، مجوزها، تکراری‌ها، یادداشت‌ها یا کارها بپرسید...",
    assistantSend: "ارسال",
    assistantStop: "توقف",
    assistantProvider: "سرویس‌دهنده",
    assistantGroupLocal: "سرورهای محلی",
    assistantGroupCloud: "سرویس‌های ابری",
    assistantGroupCustom: "سفارشی",
    assistantProtocol: "پروتکل",
    assistantBaseUrl: "آدرس پایه",
    assistantModel: "مدل",
    assistantApiKey: "کلید API",
    assistantApiKeyPlaceholder: "اختیاری برای محلی یا کلید سرور",
    assistantYou: "شما",
    assistantToolOutput: "خروجی",
    assistantRememberKey: "ذخیره کلید در این مرورگر",
    assistantRememberKeyNote: "به‌صورت پیش‌فرض خاموش است (فقط در حافظه نشست). در کد ذخیره نمی‌شود.",
    assistantTemperature: "دما",
    assistantTopP: "Top P",
    assistantMaxTokens: "حداکثر توکن",
    assistantSystemPrompt: "دستور سیستم",
    assistantToolsHeading: "اجرای ابزارهای MCP",
    assistantEnableTools: "فعال‌سازی ۱۸ ابزار MCP ایووری",
    assistantMaxToolSteps: "حداکثر گام ابزار",
    assistantRequireConfirm: "تایید قبل از اجرای ابزارهای تغییردهنده",
    assistantBudgetHeading: "بودجه توکن و هزینه",
    assistantSessionBudget: "سقف هزینه نشست (دلار)",
    assistantInputCost: "هزینه ورودی $/1M توکن",
    assistantOutputCost: "هزینه خروجی $/1M توکن",
    assistantSpent: "مصرف شده",
    assistantTokens: "توکن",
    assistantBudgetExceeded: "سقف بودجه نشست پر شده است. برای ادامه مقدار سقف را در تنظیمات مدل افزایش دهید.",
    assistantApproveTool: "تایید",
    assistantDenyTool: "رد",
    assistantToolPending: "در انتظار تایید",
    assistantToolDone: "انجام شد",
    assistantToolDenied: "رد شد",
    assistantToolError: "خطا",
    assistantCopy: "کپی",
    assistantCopied: "کپی شد",
    assistantRetry: "تلاش مجدد",
    assistantStarterStats: "خلاصه فضای ذخیره‌سازی و سلامت کتابخانه",
    assistantStarterDupes: "پیدا کردن فایل‌های تکراری و فضای هدررفته",
    assistantStarterFonts: "جستجوی آرشیوهای دارای فونت Roboto.ttf",
    assistantStarterPlan: "اجرای پیش‌برنامه آزمایشی کائلوون",
    assistantLocalHint: "اتصال مستقیم از مرورگر یا دسکتاپ به آدرس محلی.",
    assistantCloudHint: "ارسال از طریق پراکسی امن HTTPS با فهرست مجاز دامنه.",

    notesSearchPlaceholder: "جستجوی یادداشت‌ها...",
    notesNew: "یادداشت جدید",
    notesUntitled: "یادداشت بدون عنوان",
    notesEmptyPreview: "یادداشت خالی",
    notesNoMatch: "یادداشتی با این فیلتر یافت نشد.",
    notesEmptyEditor: "یک یادداشت انتخاب کنید یا یادداشت جدید بسازید.",
    notesCatAll: "همه",
    notesCatGeneral: "عمومی",
    notesCatBrief: "بریف",
    notesCatDirection: "جهت هنری",
    notesCatLicense: "مجوز",
    notesNoAsset: "بدون دارایی پیوندشده",
    notesNoProject: "بدون پروژه پیوندشده",
    notesOpenAsset: "باز کردن فایل",
    notesUpdated: "به‌روزرسانی",
    notesTitlePlaceholder: "عنوان",
    notesBodyPlaceholder: "بریف خلاقانه، بازخورد مشتری، مشخصات چاپ یا یادآوری مجوز را بنویسید...",

    tasksTitle: "کارها",
    tasksSubtitle: "ترمیم آرشیوها، بررسی مجوزها و پیگیری‌های تحویل.",
    tasksOpen: "باز",
    tasksDone: "انجام شده",
    tasksAll: "همه",
    tasksNewPlaceholder: "کار جدید...",
    tasksPriorityHigh: "اولویت بالا",
    tasksPriorityNormal: "اولویت عادی",
    tasksPriorityLow: "اولویت پایین",
    tasksLinkAsset: "پیوند به فایل",
    tasksLinkProject: "پیوند به پروژه",
    tasksClearCompleted: "پاک کردن انجام‌شده‌ها",
    tasksEmpty: "کاری در این بخش نیست.",
    tasksDuePrefix: "سررسید",

    kaelovunSubtitle: "صف ورود، برنامه‌ریزی آزمایشی، بررسی سلامت و فایل‌های مانیفست سایدکار.",
    kaelovunHealth: "سلامت موتور",
    kaelovunDryRun: "پیش‌برنامه",
    kaelovunVerify: "اعتبارسنجی",
    kaelovunStandalone: "نسخه مستقل",
    kaelovunPipeline: "پایپ‌لاین",
    kaelovunCancel: "لغو",
    kaelovunProcessed: "پردازش‌شده",
    kaelovunFailed: "ناموفق",
    kaelovunSkipped: "ردشده",
    kaelovunWarnings: "هشدارها",
    kaelovunInboxTitle: "صف _Inbox",
    kaelovunAutoWatch: "پایش خودکار _Inbox",
    kaelovunDropTitle: "فایل‌ها یا پوشه‌ها (با همه زیرپوشه‌ها) را برای اسکن و پردازش اینجا رها کنید",
    kaelovunBrowse: "انتخاب فایل",
    kaelovunBrowseFolder: "اسکن پوشه",
    kaelovunProcessNext: "پردازش بعدی",
    kaelovunProcessAll: "پردازش همه",
    kaelovunColFile: "فایل",
    kaelovunColType: "نوع",
    kaelovunColSize: "اندازه",
    kaelovunColStatus: "وضعیت",
    kaelovunColAction: "عملیات",
    kaelovunInboxEmpty: "صف _Inbox خالی است.",
    kaelovunIngest: "پردازش",
    kaelovunProfileTitle: "پروفایل آرشیو",
    kaelovunEngine: "موتور",
    kaelovunTargetFormat: "فرمت مقصد",
    kaelovunCompression: "فشرده‌سازی",
    kaelovunVerification: "بررسی صحت",
    kaelovunWriteSidecar: "ساخت فایل سایدکار .kaelovun.json",
    kaelovunInteractiveNaming: "پنجره نام‌گذاری تعاملی",
    kaelovunReachability: "دسترسی موتورها",
    kaelovunReady: "آماده",
    kaelovunStandby: "آماده‌باش",
    kaelovunEventLog: "گزارش رویدادها (kaelovun-cli --json)",
    kaelovunNoEvents: "هنوز رویدادی ثبت نشده است.",
    kaelovunPause: "توقف صف",
    kaelovunResume: "ادامه صف",
    kaelovunQueuePaused: "صف پس از آرشیو فعلی متوقف می‌شود",
    kaelovunResumeFailed: "ادامه کارهای ناموفق",
    kaelovunConvertArchives: "تبدیل آرشیوها",
    kaelovunSettingsReset: "بازنشانی تنظیمات",
    kaelovunSettingsBasic: "نمای آرشیو",
    kaelovunSettingsAdvanced: "فشرده‌سازی، ایمنی و ابزارها",
    kaelovunSolid: "حالت پیوسته",
    kaelovunSolidSolid: "پیوسته",
    kaelovunSolidType: "گروه‌بندی بر اساس نوع",
    kaelovunSolidOff: "خاموش",
    kaelovunDictMb: "دیکشنری (مگابایت)",
    kaelovunRecoveryPct: "رکورد بازیابی (درصد)",
    kaelovunThreads: "نخ‌ها (0 = خودکار)",
    kaelovunStorePrecompressed: "ذخیره فایل‌های از قبل فشرده‌شده",
    kaelovunTestArchive: "آزمایش آرشیو پس از ساخت",
    kaelovunExportPreviews: "خروجی پیش‌نمایش و بندانگشتی",
    kaelovunMaxExtractGb: "محدودیت استخراج (گیگابایت)",
    kaelovunMaxRatio: "حداکثر نسبت استخراج",
    kaelovunRatioFloorMb: "حداقل پایه نسبت (مگابایت)",
    kaelovunMaxFiles: "حداکثر فایل در هر آرشیو",
    kaelovunSevenzipPath: "مسیر 7-Zip",
    kaelovunSevenzipPlaceholder: "برای تشخیص خودکار خالی بگذارید",
    kaelovunWorkspacePath: "پوشه فضای کار",
    kaelovunWorkspacePlaceholder: "برای پوشه موقت سیستم خالی بگذارید",
    kaelovunAfterConvert: "پس از تبدیل",
    kaelovunAfterKeep: "نگه داشتن فایل اصلی",
    kaelovunAfterRecycle: "فرستادن فایل اصلی به سطل بازیافت",
    kaelovunNamingMode: "حالت نام‌گذاری",
    kaelovunNamingManual: "دستی",
    kaelovunNamingAutomation: "خودکار",
    kaelovunKeepOriginal: "نگه داشتن فایل اصلی پس از تبدیل",
    kaelovunNoCleanup: "نگه داشتن فایل‌های موقت فضای کار",
    kaelovunNoCleanupHint: "گزینه اشکال‌زدایی: فایل‌های موقت استخراج‌شده را برای بررسی نگه می‌دارد.",
    kaelovunRevealNone: "هنوز آرشیوی برای نمایش وجود ندارد.",
    kaelovunResumeNone: "کار ناتمامی از نشست قبلی وجود ندارد",
    kaelovunReportsTitle: "گزارش‌های آرشیو",
    kaelovunNoReports: "هنوز گزارش آرشیوی ثبت نشده است.",
    kaelovunReportCopy: "کپی",
    kaelovunReportCopyLatest: "کپی آخرین گزارش",
    kaelovunRevealArchive: "نمایش آرشیو",
    kaelovunClearReports: "پاک کردن",
    kaelovunCopyFailed: "کپی گزارش در کلیپ‌بورد ممکن نشد.",

    convertTitle: "تبدیل آرشیوها",
    convertSubtitle: "آرشیوها یا پوشه‌ها را با مقصد، فشرده‌سازی و رفتار فایل اصلی از تنظیمات آرشیو تبدیل کنید.",
    convertInputsLabel: "آرشیوها و پوشه‌های برای تبدیل",
    convertAddFiles: "افزودن آرشیو",
    convertAddFolder: "افزودن پوشه",
    convertClear: "پاک کردن فهرست",
    convertRemove: "حذف",
    convertEmpty: "هنوز آرشیو یا پوشه‌ای افزوده نشده است. آن‌ها را اینجا رها کنید یا از دکمه‌ها استفاده کنید.",
    convertTarget: "فرمت مقصد",
    convertLevel: "فشرده‌سازی",
    convertOriginal: "فایل‌های اصلی",
    convertOutputDir: "پوشه خروجی",
    convertOutputDirPlaceholder: "برای نوشتن کنار هر آرشیو خالی بگذارید",
    convertPassword: "گذرواژه",
    convertOnlyIfSmaller: "نگه داشتن تبدیل فقط وقتی کوچک‌تر است",
    convertRecursive: "شامل زیرپوشه‌ها",
    convertParanoid: "اعتبارسنجی سخت‌گیرانه",
    convertPreview: "پیش‌نمایش",
    convertRun: "تبدیل",
    convertStop: "توقف",
    convertClose: "بستن",
    convertRecycleWarning: "فایل‌های اصلی پس از تبدیل موفق به سطل بازیافت فرستاده می‌شوند.",
    convertRecycleConfirm: "تایید و تبدیل",
    convertRecycleCancel: "بازگشت",
    convertNoInputs: "حداقل یک آرشیو یا پوشه اضافه کنید.",
    convertResults: "نتایج",
    convertNoResults: "هنوز نتیجه‌ای ثبت نشده است.",
    convertScanSettingsHint: "مقصد، سطح و رفتار فایل اصلی از تنظیمات آرشیو خوانده می‌شوند.",

    dupsSubtitle: "کپی‌های دقیق، بسته‌های هم‌پوشان و فایل‌های داخلی مشترک.",
    dupsUndoLast: "واگرد آخرین پاک‌سازی",
    dupsAll: "همه",
    dupsExact: "دقیق",
    dupsOverlap: "هم‌پوشان",
    dupsShared: "مشترک",
    dupsKeep: "نگهداری",
    dupsPrefer7z: "اولویت با 7z",
    dupsSmallest: "کوچک‌ترین",
    dupsNewest: "جدیدترین",
    dupsMergeMeta: "ادغام فراداده",
    dupsReclaimable: "قابل آزادسازی",
    dupsEmpty: "گروه تکراری برای این فیلتر یافت نشد.",
    dupsKeepAndRecycle: "نگهداری و بازیافت",
    dupsInspect: "بررسی",
    dupsNoTags: "بدون برچسب",
    dupsStars: "ستاره",

    healthTitle: "سلامت و یکپارچگی کتابخانه",
    healthSubtitle: "بررسی دوره‌ای خرابی فایل با kaelovun-cli --verify-only، پیگیری آرشیوهای چندبخشی و سایدکارها.",
    healthRunSweep: "اجرای بررسی سلامت",
    healthVerified: "آرشیوهای تاییدشده",
    healthFlagged: "دارای هشدار / بررسی‌نشده",
    healthMissingSidecar: "فاقد سایدکار",
    healthSplitSets: "آرشیوهای چندبخشی",
    healthScheduleTitle: "زمان‌بندی بررسی سلامت در زمان بیکاری",
    healthScheduleDesc: "هنگام بیکاری برنامه CRC32 را بررسی کرده و زمان last_verified_at را ثبت می‌کند.",
    healthManual: "فقط دستی",
    health24h: "هر ۲۴ ساعت",
    healthWeekly: "هفتگی",
    healthMonthly: "ماهانه",
    healthColPackage: "بسته",
    healthColStatus: "وضعیت",
    healthColSidecar: "سایدکار",
    healthColSize: "اندازه",
    healthColLastVerified: "آخرین بررسی",
    healthColActions: "عملیات",
    healthPresent: "موجود",
    healthMissing: "ناموجود",
    healthNever: "هرگز",
    healthBuildSidecar: "ساخت سایدکار",

    fontsTitle: "هوش فونت و مجوزها",
    fontsSubtitle: "گردآوری‌شده از طبقه‌بندی LICENSE_DOC کائلوون و فونت‌های داخلی کتابخانه.",
    fontsCommercialOk: "مجاز برای کار تجاری",
    fontsMissingLicense: "هشدار نبود مجوز",
    fontsUniqueEmbedded: "فونت‌های داخلی یکتا",
    fontsAuditHeading: "بررسی مجوز بسته‌ها",
    fontsInventoryHeading: "فهرست فونت‌های داخلی کتابخانه",
    fontsColPackage: "بسته",
    fontsColTier: "سطح مجوز",
    fontsColFile: "فایل مجوز",
    fontsColSummary: "خلاصه",
    fontsColFontFile: "فایل فونت",
    fontsColFamily: "خانواده",
    fontsColFormat: "فرمت",
    fontsColSize: "اندازه",
    fontsColPackages: "بسته‌ها",
    fontsNoneDetected: "یافت نشد",

    autoTitle: "خودکارسازی، افزونه‌ها و میزهای کار",
    autoSubtitle: "کنترل پایپ‌لاین‌ها، ماکروها، قالب‌های فراداده، افزونه‌ها، چیدمان‌ها، میان‌برها و گزارش فعالیت.",
    autoTabPipelines: "پایپ‌لاین‌ها",
    autoTabMacros: "ماکروها",
    autoTabTemplates: "قالب‌ها",
    autoTabPlugins: "افزونه‌ها",
    autoTabWorkstations: "میز کار و کلیدها",
    autoTabActivity: "گزارش فعالیت",
    autoMacroName: "نام ماکرو",
    autoStepAction: "عملیات گام",
    autoParameter: "پارامتر",
    autoSaveMacro: "ذخیره ماکرو",
    autoRun: "اجرا",
    autoApplySelected: "اعمال روی انتخاب‌شده‌ها",
    autoEnabled: "فعال",
    autoDisabled: "غیرفعال",
    autoWorkstationPresets: "چیدمان‌های آماده",
    autoApply: "اعمال",

    cmdPlaceholder: "جستجوی دستور، موتور یا دارایی...",
    cmdEmpty: "دستوری یافت نشد.",
    cmdGroupNav: "ناوبری",
    cmdGroupEngines: "موتورها",
    cmdGroupActions: "عملیات",
    cmdGroupSearch: "جستجوی سریع",

    namingTitle: "نام‌گذاری بسته قبل از آرشیو",
    namingPaused: "متوقف روی",
    namingFinalName: "نام نهایی آرشیو",
    namingEntries: "موارد شناسایی‌شده",
    namingCancel: "لغو",
    namingSkip: "رد کردن فعلا",
    namingUseDefaultsRest: "استفاده از نام‌های پیش‌فرض برای بقیه",
    namingConfirm: "تایید و آرشیو",
    namingHistoryHint: "کلیدهای بالا و پایین نام‌های ذخیره‌شده را فرامی‌خوانند. Tab پیشوند را کامل می‌کند.",

    viewerPreview: "پیش‌نمایش",
    viewerNoPreview: "پیش‌نمایشی موجود نیست",
    viewerArchive: "آرشیو",
    viewerContactSheet: "برگه تماس",
    viewerModel3d: "مدل سه‌بعدی",
    viewerFont: "نمونه فونت",
    viewerCode: "کد / مجوز",
    viewerVerify: "بررسی",
    viewerConvert: "کوچک‌ترین فرمت",
    viewerContents: "محتوا",
    viewerFilterEntries: "فیلتر فایل‌های آرشیو...",
    viewerPeek: "بازدید",
    viewerExtract: "استخراج",
    viewerClosePeek: "بستن بازدید",
    viewerCompare: "مقایسه",
    viewerSplitSlider: "اسلایدر دوتایی",
    viewerSideBySide: "کنار هم",
    viewerDiffOverlay: "پوشش تفاوت",
    viewerWireframe: "توری",
    viewerShaded: "سایه‌دار",
    viewerReset: "بازنشانی",
    viewerLoadFont: "بارگذاری TTF/OTF/WOFF2",
    viewerCloseViewer: "بستن نمایشگر",
    viewerPrevPackage: "بسته قبلی",
    viewerNextPackage: "بسته بعدی",
    viewerCloseCompare: "بستن مقایسه",
    viewerSplitSliderPos: "موقعیت اسلایدر مقایسه",
    viewerFontPreviewLabel: "متن پیش‌نمایش فونت",
    viewerLoadedFontFace: "فونت زنده بارگذاری شد از",
    viewerColPath: "مسیر",
    viewerColCategory: "دسته",
    viewerColSize: "اندازه",
    viewerColCrc32: "CRC32",
    viewerColAction: "عملیات",

    engineHintLookForge: "رنگ و LUT سه‌بعدی",
    engineHintTypeVault: "فونت و مجوز",
    engineHintOrbitRender: "نمای گردان سه‌بعدی",
    engineHintRightsGuard: "ماتریس مجوز",
    engineHintShipPack: "بسته تحویل مشتری",
    engineHintMindIndex: "جستجوی معنایی",
    enginesAriaLabel: "موتورهای هم‌سطح",

    lookforgeSubtitle: "تنظیم رنگ با LUT سه‌بعدی .cube، استخراج پالت ادراکی، بررسی گاموت CMYK و برگه تماس PNG.",
    lookforgeLoadLut: "بارگذاری LUT .cube",
    lookforgeContactSheet: "برگه تماس",
    lookforgeSelectAsset: "انتخاب فایل برای LookForge",
    lookforgeLutStrength: "شدت LUT",
    lookforgePresetsHeading: "پیش‌تنظیم‌های LUT سه‌بعدی",
    lookforgeCustomPrefix: "سفارشی",
    lookforgeLutLoaded: "LUT سه‌بعدی بارگذاری شد",
    lookforgePaletteHeading: "پالت ادراکی و گاموت CMYK",
    lookforgeSafeCmyk: "پوشش چاپ CMYK ایمن",
    lookforgeGamutChromaWarn: "رنگ RGB با اشباع بالا ممکن است در چاپ CMYK کدر شود.",
    lookforgeGamutTacWarn: "پوشش کل جوهر از سقف ۳۰۰٪ TAC بیشتر است.",
    lookforgeLutInvalid: "فایل .cube LUT سه‌بعدی نامعتبر است",
    lookforgeLutToastLoaded: "LUT بارگذاری شد",
    lookforgeSheetDownloaded: "برگه تماس PNG از LookForge دانلود شد",
    lookforgePresetNeutralName: "خنثی استودیو",
    lookforgePresetNeutralDesc: "LUT سه‌بعدی یک‌به‌یک (بدون تغییر رنگ)",
    lookforgePresetWarmName: "فیلم ادیتوریال گرم",
    lookforgePresetWarmDesc: "هایلایت عاجی نرم، میانه گرم و سایه‌های کمی روشن",
    lookforgePresetCoolName: "سنگ لوح معماری سرد",
    lookforgePresetCoolDesc: "اشباع کنترل‌شده با سایه‌های آبی فولادی تیز",
    lookforgePresetMatteName: "مات چاپی ۲۳۸۳",
    lookforgePresetMatteDesc: "شبیه‌سازی چاپ مات کلاسیک با سایه‌های سبزآبی ملایم",

    typevaultSubtitle: "بررسی جداول فونت OpenType/Variable، فعال‌سازی پروژه‌محور و کنترل مجوز.",
    typevaultInspectBtn: "بررسی TTF / OTF",
    typevaultParseError: "خواندن هدر فونت SFNT ناموفق بود",
    typevaultParsedToast: "تحلیل شد",
    typevaultTablesLabel: "جدول SFNT",
    typevaultVariableFont: "فونت متغیر",
    typevaultAxesSuffix: "محور",
    typevaultYes: "بله",
    typevaultStatic: "ثابت",
    typevaultKerning: "کرنینگ / GPOS",
    typevaultPresent: "موجود",
    typevaultNotDetected: "یافت نشد",
    typevaultScripts: "پوشش خط‌ها",
    typevaultTablesPrefix: "جداول",
    typevaultEmbeddedHeading: "فونت‌های داخل کتابخانه",
    typevaultActiveScope: "مجموعه فعال برای پروژه:",
    typevaultScopeAria: "محدوده فعال‌سازی فونت پروژه",
    typevaultColFont: "فونت",
    typevaultColFormat: "فرمت",
    typevaultColSize: "اندازه",
    typevaultColLicense: "وضعیت مجوز",
    typevaultColActivation: "فعال‌سازی پروژه",
    typevaultPacksSuffix: "بسته",
    typevaultActiveInProject: "فعال در پروژه",
    typevaultActivate: "فعال‌سازی",
    typevaultConflictBlocked: "در بسته‌ای فقط شخصی قرار دارد؛ نیاز به ارتقای تجاری است.",
    typevaultConflictWarn: "حداقل یکی از بسته‌های شامل این فونت فاقد سند مجوز تاییدشده است.",
    typevaultConflictOk: "مجوز تجاری / OFL در همه بسته‌های مرجع تایید شده است.",

    orbitSubtitle: "نمای گردان تعاملی .OBJ، .glTF و .GLB، بررسی توری سیمی، بررسی متریال و ذخیره تصویر PNG.",
    orbitLoadObj: "بارگذاری .OBJ / .glTF / .GLB",
    orbitSnapshotBtn: "ذخیره PNG",
    orbitSnapshotSaved: "تصویر PNG از OrbitRender ذخیره شد",
    orbitShaded: "سایه‌دار",
    orbitWireframe: "توری سیمی",
    orbitPause: "توقف چرخش",
    orbitSpin: "چرخش ۳۶۰ درجه",
    orbitYaw: "چرخش افقی",
    orbitTilt: "زاویه عمودی",
    orbitVertices: "رئوس",
    orbitFaces: "وجه‌ها",
    orbitNormals: "نرمال‌ها",
    orbitUvs: "مختصات UV",
    orbitBounds: "ابعاد",
    orbitMissingMtl: "نام متریال‌ها بدون کتابخانه بافت .mtl متصل ارجاع داده شده‌اند.",
    orbitDesktopHint: "در نسخه دسکتاپ، سایدکار این بخش را به رندرهای بدون رابط Blender برای فایل‌های .glb، .fbx و .blend گسترش می‌دهد.",

    rightsSubtitle: "ماتریس شفافیت مجوز پروژه و خروجی مانیفست امضاشده با SHA-256 (HTML/PDF یا JSON).",
    rightsExportHtmlBtn: "مانیفست امضاشده (PDF/HTML)",
    rightsExportHtmlToast: "مانیفست HTML امضاشده خروجی گرفته شد (چاپ به PDF)",
    rightsExportJsonToast: "ماتریس JSON مجوز خروجی گرفته شد",
    rightsProjectScope: "محدوده پروژه",
    rightsScopeAria: "محدوده بررسی مجوز",
    rightsFullVault: "کل مخزن",
    rightsSignedBy: "امضاشده توسط",
    rightsSignerAria: "نام امضاکننده مانیفست",
    rightsCommercialSuffix: "تجاری",
    rightsReviewSuffix: "نیاز به بررسی",
    rightsBlockedSuffix: "مسدود",
    rightsLastHash: "SHA-256 آخرین خروجی",
    rightsColPackage: "بسته",
    rightsColTier: "سطح مجوز",
    rightsColLicenseDoc: "سند مجوز",
    rightsColFonts: "فونت‌ها",
    rightsColNote: "یادداشت شفافیت",
    rightsNone: "ندارد",
    rightsTierCommercial: "تجاری",
    rightsTierAttribution: "با ذکر منبع",
    rightsTierPersonal: "شخصی",
    rightsTierMissing: "ناموجود",
    rightsTierUnknown: "نامشخص",
    rightsStatusCleared: "تاییدشده",
    rightsStatusReview: "نیاز به بررسی",
    rightsStatusBlocked: "مسدود",
    rightsSignerDefault: "مدیر استودیو",
    rightsNoteCommercial: "تایید شده برای استفاده تجاری",
    rightsNoteAttribution: "درج نام سازنده در فایل‌های تحویلی الزامی است",
    rightsNotePersonal: "برای تحویل به مشتری مسدود است؛ مجوز را ارتقا دهید",
    rightsNoteMissing: "پیش از تحویل سند مجوز یا EULA را پیوست کنید",
    rightsNoteUnknown: "بررسی حقوقی دستی توصیه می‌شود",

    shipSubtitle: "چیدمان بسته تحویل، فونت‌های مرتب‌شده، گالری وب HTML و چک‌سام SHA-256.",
    shipExportGallery: "خروجی گالری تحویل",
    shipSumsToast: "فایل SHA256SUMS.txt دانلود شد",
    shipGalleryToast: "گالری وب HTML مشتری دانلود شد",
    shipBundleName: "نام بسته",
    shipBundleNameAria: "نام بسته تحویل",
    shipSource: "منبع",
    shipSourceAria: "منبع تحویل",
    shipProjectBasket: "سبد پروژه",
    shipFullVault: "کل مخزن",
    shipPackagesUnit: "بسته",
    shipFontsUnit: "فونت",
    shipEmptyBasket: "سبد شما خالی است. یک پروژه انتخاب کنید یا فایل‌ها را به سبد اضافه نمایید.",
    shipLayoutPreview: "پیش‌نمایش ساختار پوشه‌ها",
    shipWebGalleryHint: "(گالری وب)",
    shipRemove: "حذف",
    shipChecksumHeading: "مانیفست واقعی چک‌سام SHA-256",

    mindSubtitle: "جستجوی آفلاین بر اساس رنگ غالب، برچسب‌ها، یادداشت‌ها و محتوای آرشیو.",
    mindPlaceholder: "توصیف کنید دنبال چه هستید (مثلا بسته‌بندی سفالی مینیمال در نور نرم روز)...",
    mindSearchAria: "عبارت جستجوی معنایی تصویری",
    mindEmpty: "هنوز نتیجه مفهومی یافت نشد. کلیدواژه‌های رنگ (تراکوتا، کرم، ذغالی، برنجی) را با موضوع (بسته‌بندی، پوستر، چراغ، بافت) ترکیب کنید.",
    mindMatchPct: "تطابق",
    mindOpen: "باز کردن",
    mindMatchedPrefix: "تطابق",

    sc_cmd_palette: "باز کردن پالت فرمان",
    sc_focus_search: "فوکوس روی جستجوی آرشیو",
    sc_open_library: "رفتن به کتابخانه",
    sc_open_assistant: "رفتن به دستیار هوش مصنوعی",
    sc_open_notes: "رفتن به یادداشت‌ها",
    sc_open_tasks: "رفتن به کارها",
    sc_open_kaelovun: "باز کردن پایپ‌لاین کائلوون",
    sc_open_engines: "رفتن به موتورها",
    sc_open_tools: "رفتن به ابزارها",
    sc_open_settings: "باز کردن تنظیمات",
    sc_open_shortcuts: "نمایش میان‌برهای صفحه‌کلید",
    sc_toggle_sidebar: "نمایش/مخفی کردن نوار کناری",
    sc_toggle_inspector: "نمایش/مخفی کردن بازرس",
    sc_open_about: "درباره Evoury",
    sc_page_next: "صفحه بعد",
    sc_page_prev: "صفحه قبل",
    sc_quick_look: "پیش‌نمایش سریع / نمایشگر",
    sc_compare_versions: "مقایسه نسخه‌های پشته",
    sc_open_archive: "??? ???? ????? ?? ?????? ???????",
    sc_open_stack_archives: "??? ???? ??? ???????? ????",
    sc_slide_prev: "اسلاید قبلی پشته",
    sc_slide_next: "اسلاید بعدی پشته",
    sc_toggle_favorite: "تغییر وضعیت برگزیده",
    sc_trash_selected: "انتقال به سطل بازیافت",
    sc_undo: "بازگرداندن آخرین کار",
    sc_redo: "تکرار آخرین کار",
    sc_redo_alt: "تکرار (کلید جایگزین)",

    colorSlate: "سربی",
    colorCharcoal: "ذغالی",
    colorTeal: "سبزآبی",
    colorTerracotta: "تراکوتا",
    colorBrass: "برنجی",
    colorTravertine: "تراورتن",

    ariaPrimaryNav: "ناوبری اصلی",
    ariaFilterSidebar: "فیلتر کتابخانه‌ها، پروژه‌ها و برچسب‌ها",
    ariaClearSidebarFilter: "پاک کردن فیلتر نوار کناری",
    ariaAddCollection: "افزودن مجموعه",
    ariaAddProject: "افزودن پروژه",
    ariaViewMode: "حالت نمایش",
    ariaGridView: "نمای شبکه‌ای",
    ariaListView: "نمای فهرستی",
    ariaStackVersions: "پشته‌بندی نسخه‌ها",
    ariaToolsTabs: "ابزارها",
    ariaSearchLibrary: "جستجو در کتابخانه و محتوای آرشیوها",
    ariaClearSearch: "پاک کردن جستجو",
    ariaOpenCmdPalette: "باز کردن پالت فرمان",
    ariaToggleInspector: "نمایش/مخفی کردن بازرس",
    ariaCloseInspector: "بستن بازرس",
    ariaBrowseContents: "مرور محتوای آرشیو",
    ariaVerifyIntegrity: "بررسی سلامت آرشیو",
    ariaRegeneratePreview: "تولید دوباره پیش‌نمایش",
    ariaAddFavorite: "افزودن به برگزیده‌ها",
    ariaRemoveFavorite: "حذف از برگزیده‌ها",
    ariaRating: "امتیاز",
    ariaSetCover: "انتخاب به عنوان کاور پشته",
    ariaUnstackVersion: "خارج کردن از پشته",
    ariaLinkVersion: "پیوند دارایی دیگر به عنوان نسخه",
    ariaAssetNotes: "یادداشت دارایی",
    ariaColorFilter: "فیلتر رنگ",
    ariaClearSimilar: "پاک کردن فیلتر شباهت بصری",
    ariaSortAssets: "مرتب‌سازی دارایی‌ها",
    ariaThumbSize: "اندازه بندانگشتی شبکه",
    ariaClearSelection: "پاک کردن انتخاب",
    ariaCloseAbout: "بستن پنجره درباره",

    kaelovunEngineAdobe: "Adobe (COM + JSX)",
    kaelovunEngineAffinity: "Affinity (MCP)",
    kaelovunLevelBest: "بهترین",
    kaelovunLevelNormal: "معمولی",
    kaelovunLevelFast: "سریع",
    kaelovunVerifyParanoid: "سخت‌گیرانه (CRC32)",
    kaelovunVerifyStandard: "استاندارد",
    kaelovunLaunchNotice: "در نسخه دسکتاپ Tauri، این گزینه برنامه مستقل Kaelovun.exe را اجرا می‌کند.",
    kaelovunAddedInbox: "به _Inbox افزوده شد",

    assistantProtocolOpenAI: "سازگار با OpenAI",
    assistantProtocolAnthropic: "پیام‌های Anthropic",
    aboutLicenseName: "مجوز PolyForm Non-Commercial v1.0.0",

    toastSettingsExported: "تنظیمات Evoury و Kaelovun به‌صورت JSON خروجی گرفته شد",
    toastClearedBasket: "سبد پروژه پاک شد",
    toastExtracted: "استخراج شد",
    toastRated: "امتیاز ثبت شد",
    toastRatingCleared: "پاک شد",
    toastStars: "ستاره",
    toastAddedTag: "برچسب افزوده شد",
    toastRenamed: "تغییر نام انجام شد",
    toastApplied: "اعمال شد",
    toastMovedTrash: "به سطل بازیافت منتقل شد (قابل بازگردانی)",
    toastRestored: "بازیابی شد",
    toastUndid: "بازگردانده شد",
    toastRedid: "دوباره اعمال شد",
    toastStacked: "پشته‌بندی شد",
    toastUnstacked: "از پشته خارج شد",
    toastStackedMany: "نسخه‌ها در یک کارت پشته‌بندی شدند",
    toastDeletedNote: "یادداشت حذف شد",
    toastTaskAdded: "کار افزوده شد",
    toastClearedTasks: "کارهای انجام‌شده پاک شدند",
    toastCreatedCollection: "مجموعه ایجاد شد",
    toastCreatedProject: "پروژه ایجاد شد",
    toastSavedSearch: "جستجو ذخیره شد",
    toastLinkedAssets: "دارایی‌ها پیوند داده شدند",
    toastRegisteredLibrary: "کتابخانه ثبت شد",
    toastScannedLibrary: "اسکن کتابخانه کامل شد",
    toastLibraryUpdated: "کتابخانه به‌روزرسانی شد",
    toastLibraryRemoved: "کتابخانه حذف شد",
    toastLibraryScanFailed: "اسکن کتابخانه ناموفق بود",
    toastScanDesktopOnly: "اسکن پوشه‌ها فقط در نسخه دسکتاپ در دسترس است",
    toastLibraryDuplicate: "پوشه‌ای با این مسیر قبلاً ثبت شده است",
    toastSelectAssetFirst: "ابتدا حداقل یک دارایی را انتخاب کنید",
    toastRecordedMacro: "ماکرو ذخیره شد",
    toastHealthComplete: "بررسی سلامت موتورهای کائلوون کامل شد",
    toastDryRunReady: "برنامه آزمایشی آماده است. هیچ فایلی تغییر نکرد.",
    toastVerifiedCount: "تایید شد",
    toastConverted: "تبدیل شد",
    toastRegeneratedPreview: "پیش‌نمایش به‌روزرسانی شد",
    toastNoPreviewFound: "پیش‌نمایشی پیدا نشد",
    toastNoInboxItems: "موردی در صف _Inbox نیست",
    toastInboxPathMissing: "مسیر فایل محلی برای این مورد _Inbox پیدا نشد. ابتدا فایل را داخل پوشه _Inbox تحت نظر بیندازید.",
    toastIngested: "وارد شد",
    toastCancellingJob: "در حال لغو کار کائلوون...",
    toastSettingsReset: "تنظیمات آرشیو کائلوون به پیش‌فرض بازنشانی شد",
    toastConvertPreviewDone: "پیش‌نمایش تبدیل آماده است",
    toastResumeDone: "کارهای ناتمام کائلوون ادامه یافت",
    toastWorkspaceReset: "محیط کاری بازنشانی شد. کتابخانه و داده‌های محلی پاک شدند.",
    toastShortcutUpdated: "میان‌بر به‌روزرسانی شد",
    toastOpenArchiveDesktopOnly: "??? ???? ????? ?? ?????? ??????? ??? ?? ???? ?????? ?? ????? ???",
    toastOpenArchiveFailed: "??? ???? ????? ???? ???",

    linkVersionSearchPlaceholder: "جستجوی دارایی برای پیوند به‌عنوان نسخه...",
    linkVersionNoMatches: "دارایی هم‌خوانی پیدا نشد",

    extractPalette: "استخراج پالت",
    extractPaletteHint: "استخراج مجدد رنگ‌های غالب و اثر انگشت بصری از بندانگشتی",
    paletteExtracting: "در حال استخراج پالت‌ها...",
    paletteEmptyHint: "هنوز پالتی ثبت نشده است. آن را از بندانگشتی استخراج کنید یا استخراج خودکار را در تنظیمات فعال نمایید.",
    toastPaletteExtracted: "پالت‌های رنگی استخراج شدند",
    toastNoPalettesFound: "پیش‌نمایشی برای استخراج پالت وجود ندارد",
    paletteIndexHeading: "پالت‌های رنگی و نمایه‌سازی بصری",
    paletteIndexHint: "رنگ‌های غالب و اثر انگشت بصری، جستجوی رنگ، پیشنهاد دارایی‌های مشابه و تشخیص نسخه‌ها را ممکن می‌سازند.",
    extractAllPalettesAutomatically: "استخراج خودکار همه پالت‌های رنگی",
    extractAllPalettesAutomaticallyHint: "همه دارایی‌ها از جمله موارد موجود و فایل‌های تازه اسکن‌شده در پس‌زمینه نمایه‌سازی می‌شوند و پالت هر دارایی ذخیره می‌گردد.",
    extractAllPalettesNow: "استخراج پالت‌های باقی‌مانده",
    extractMissingPalettes: "استخراج باقی‌مانده‌ها",

    colorSearchTitle: "جستجوی رنگ",
    colorSearchHint: "نکته: با جستجو ترکیب کنید: color:#A66544 یا color:#A66544~30 برای تحمل دلخواه دلتا-ای.",
    colorPresetsLabel: "رنگ‌های آماده",
    colorCustomLabel: "رنگ سفارشی",
    colorHexPlaceholder: "#A66544",
    colorToleranceLabel: "میزان تطابق رنگ",
    colorToleranceExact: "دقیق",
    colorToleranceClose: "نزدیک",
    colorToleranceBroad: "گسترده",
    colorLibraryColors: "رنگ‌های کتابخانه",
    ariaOpenColorSearch: "باز کردن جستجوی رنگ",
    ariaCloseColorSearch: "بستن جستجوی رنگ",

    orbitLoaded: "مدل بارگذاری شد",
    orbitParseFailed: "فایل مدل سه‌بعدی پشتیبانی نمی‌شود یا خالی است",
  },
  de: {
    navLibrary: "Mediathek",
    navAssistant: "Assistent",
    navNotes: "Notizen",
    navTasks: "Aufgaben",
    navKaelovun: "Kaelovun",
    navEngines: "Engines",
    navTools: "Werkzeuge",
    navSettings: "Einstellungen",
    navAbout: "Über",

    toolDuplicates: "Duplikate",
    toolIntegrity: "Integrität",
    toolFonts: "Schriften",
    toolAutomation: "Automation",

    filterSidebarPlaceholder: "Seitenleiste filtern...",
    vaultHeading: "Archiv",
    allAssets: "Alle Assets",
    favorites: "Favoriten",
    recycleBin: "Papierkorb",
    libraries: "Mediatheken",
    collections: "Sammlungen",
    projects: "Projekte",
    savedSearches: "Gespeicherte Suchen",
    tags: "Tags",
    showAll: "Alle anzeigen",
    showFewer: "Weniger anzeigen",
    hideSidebar: "Seitenleiste ausblenden",
    showSidebar: "Seitenleiste einblenden",
    switchToLight: "Zum hellen Modus wechseln",
    switchToDark: "Zum dunklen Modus wechseln",
    newCollectionPlaceholder: "Sammlungsname",
    newProjectPlaceholder: "Projektname",
    smartBadge: "smart",

    stacks: "Stapel",
    searchAssetsPlaceholder: "Assets suchen...",
    packagesCount: "Pakete",
    basket: "Korb",
    clear: "Leeren",
    undo: "Rückgängig",
    redo: "Wiederholen",
    commandPaletteTitle: "Befehlspalette",
    aboutTooltip: "Über Evoury v2.0.0",

    paginationPerPage: "Pro Seite",
    paginationPage: "Seite",
    paginationOf: "von",
    paginationFirst: "Erste Seite",
    paginationPrev: "Vorherige Seite",
    paginationNext: "Nächste Seite",
    paginationLast: "Letzte Seite",
    paginationAssets: "Einträge",
    paginationNotes: "Notizen",
    paginationTasks: "Aufgaben",
    paginationPackages: "Pakete",
    paginationFonts: "Schriften",

    sortNewest: "Neueste",
    sortName: "Name",
    sortSize: "Größe",
    sortRating: "Bewertung",
    selectAll: "Alle wählen",
    saveSearch: "Suche speichern",
    stackMatch: "Stapeltreffer",
    stackVersions: "Versionen stapeln",
    dismiss: "Ausblenden",
    clearFilters: "Filter löschen",
    emptyTrashTitle: "Papierkorb ist leer",
    emptyTrashDesc: "Gelöschte Pakete erscheinen hier, bis sie wiederhergestellt werden.",
    emptyLibraryTitle: "Keine passenden Pakete",
    emptyLibraryDesc: "Suchbegriff anpassen oder aktiven Farbfilter löschen.",
    selectedCount: "ausgewählt",
    tagButton: "Tag",
    tagPlaceholder: "Tag...",
    prefixPlaceholder: "Präfix...",
    templatePlaceholder: "Vorlage...",
    renameButton: "Umbenennen",
    stackButton: "Stapeln",
    filesWord: "Dateien",
    dropToStack: "Ablegen, um Versionen zu stapeln",
    insideMatch: "Innen",
    sameCrc: "gleiche CRC",
    visualPct: "visuell",
    colName: "Name",
    colFolder: "Ordner",
    colFormat: "Format",
    colSize: "Größe",
    colIntegrity: "Integrität",
    colTags: "Tags",
    ctxQuickLook: "Übersicht",
    ctxArchiveContents: "Archivinhalt",
    ctxConvert7z: "In 7z konvertieren",
    ctxConvertSmallest: "Kleinstes Format",
    ctxVerifyIntegrity: "Integrität prüfen",
    ctxRegeneratePreview: "Vorschau erneuern",
    ctxFindSimilar: "Ähnliche finden",
    ctxToggleBasket: "In Projektkorb umschalten",
    ctxCompareVersion: "Version vergleichen",
    ctxSetCover: "Als Cover festlegen",
    ctxUnstackVersion: "Aus Stapel lösen",
    ctxRestore: "Wiederherstellen",
    ctxTrash: "In den Papierkorb",

    inspectorTitle: "Informationen",
    inspectorEmpty: "Ein Paket auswählen, um Details, Versionen und Aktionen zu sehen.",
    specFormat: "Format",
    specSize: "Größe",
    specFiles: "Dateien",
    specIntegrity: "Integrität",
    specLicense: "Lizenz",
    specFonts: "Schriften",
    specModified: "Geändert",
    entriesWord: "Einträge",
    embeddedWord: "eingebettet",
    noneWord: "Keine",
    moreInfo: "Weitere Infos...",
    convertSmallest: "Kleinstes Format",
    compareWith: "Vergleichen mit",
    openArchive: "Archiv ?ffnen",
    openAllArchives: "Alle ?ffnen",
    openAllStackArchives: "Alle Stapelarchive ?ffnen",
    altsWord: "Varianten",
    versionStack: "Versionsstapel",
    versionStackHint: "Eine andere Karte hierher ziehen oder unten verknüpfen.",
    customStackTitlePlaceholder: "Eigener Stapeltitel...",
    slideLabelPlaceholder: "Bezeichnung (z. B. Kundenwahl)...",
    linkVersionOption: "Version mit dieser Karte verknüpfen...",
    coverWord: "Cover",
    slideWord: "Version",
    licenseAndFonts: "Lizenz & Schriften",
    commercialAttr: "Kommerziell (Namensn.)",
    embeddedFontsLabel: "Eingebettete Schriften",
    palette: "Palette",
    similar: "Ähnlich",
    addTagPlaceholder: "Tag hinzufügen...",
    addButton: "Hinzufügen",
    collectionsAndProjects: "Sammlungen & Projekte",
    notesLabel: "Notizen",
    linksAndHistory: "Links & Verlauf",
    moveToTrash: "In den Papierkorb",
    restoreFromTrash: "Wiederherstellen",
    quickFiles: "Dateien",
    quickVerify: "Prüfen",

    settingsTitle: "Einstellungen",
    settingsSubtitle: "Sprache, Erscheinungsbild, Tastaturkurzbefehle, Farbthemen und Mediathek-Ordner.",
    exportJson: "JSON exportieren",
    resetWorkspace: "Arbeitsbereich zurücksetzen",
    startupHeading: "Autostart & Infobereich",
    startupHint: "Wählen Sie einen Startmodus oder keinen. Schließen in den Infobereich ist unabhängig.",
    startupRunAtStartup: "Bei Systemstart öffnen",
    startupRunAtStartupInTray: "Bei Systemstart im Infobereich starten",
    startupCloseToTray: "In den Infobereich schließen",
    startupMutualNote: "Nur eine der beiden Startoptionen kann aktiv sein.",
    startupDesktopOnly: "Diese Optionen sind nur in der Desktop-App wirksam.",
    languageHeading: "Sprache",
    languageHint: "Sprache der Oberfläche ändern. Persisch aktiviert Rechts-nach-Links.",
    directionLabel: "Richtung",
    appearanceHeading: "Erscheinungsbild",
    macosLight: "macOS Hell",
    macosDark: "macOS Dunkel",
    colorThemesHeading: "Farbthemen",
    filterAll: "Alle",
    filterDark: "Dunkel",
    filterLight: "Hell",
    activeLabel: "Aktiv",
    libraryFoldersHeading: "Mediathek-Ordner & Bereich",
    allowedLabel: "Erlaubt",
    libraryLabelPlaceholder: "Name der Mediathek",
    libraryPathPlaceholder: "Pfad (z. B. F:/StockVault)",
    addLibrary: "Ordner hinzufügen",
    libraryScan: "Scannen",
    libraryScanAll: "Alle scannen",
    libraryScanning: "Wird gescannt...",
    libraryEdit: "Bearbeiten",
    libraryDelete: "Löschen",
    librarySave: "Speichern",
    libraryCancel: "Abbrechen",
    libraryBrowse: "Ordner wählen",
    libraryPickFolderTitle: "Mediathek-Ordner auswählen",
    libraryDeleteConfirm: "Diese Mediathek und ihre katalogisierten Einträge löschen?",
    libraryNeverScanned: "Noch nicht gescannt",
    libraryLastScanned: "Letzter Scan:",
    libraryScanHint: "Der Scan katalogisiert unterstützte Kreativdateien und liest .kaelovun.json-Begleitdateien. Dateien in _Inbox werden übersprungen.",
    libraryNoFolders: "Noch keine Mediathek-Ordner registriert.",
    aboutEvoury: "Über Evoury",
    languageChangedToast: "Sprache auf Deutsch gestellt",
    desktopSidecarHeading: "Desktop-Sidecar-Konfiguration (src-tauri/tauri.conf.json)",
    desktopSidecarDesc: "assetScope auf registrierte Mediatheken begrenzt, write_sidecar standardmäßig aktiv und SQLite-FTS5-Migration v003_fts_and_integrity.rs enthalten.",
    shortcutsEditorHeading: "Tastaturkurzbefehle",
    shortcutsEditorHint: "Auf eine Tastenkombination klicken und neue Tasten drücken. Änderungen gelten sofort.",
    shortcutsResetDefaults: "Standard wiederherstellen",
    shortcutsRecording: "Tasten drücken...",
    shortcutsClickToRebind: "Zum Ändern klicken",
    shortcutsConflictPrefix: "Konflikt mit",

    aboutTitle: "Über Evoury",
    aboutVersion: "Version",
    aboutDone: "Fertig",
    aboutCoreApp: "Hauptprogramm",
    aboutPipeline: "Pipeline",
    aboutMcp: "MCP",
    aboutCli: "CLI",
    aboutLicense: "Lizenz",
    shortcutsTitle: "Tastaturkurzbefehle",
    shortcutsGroupNav: "Navigation",
    shortcutsGroupTriage: "Mediathek",
    shortcutsGroupViewer: "Betrachter",
    shortcutsGroupCuration: "Bearbeitung",
    shortcutsGroupKaelovun: "Kaelovun",
    shortcutsGroupGeneral: "Allgemein",
    shortcutMoveAssets: "Zwischen Assets wechseln",
    shortcutQuickLook: "Übersicht öffnen",
    shortcutFavorite: "Favorit umschalten",
    shortcutRate: "Auswahl bewerten",
    shortcutStackSlide: "Vorherige / nächste Version im Stapel",
    shortcutCompare: "Gestapelte Versionen vergleichen",
    shortcutTrash: "Auswahl in den Papierkorb",
    shortcutUndo: "Letzte Aktion rückgängig",
    shortcutRedo: "Letzte Aktion wiederholen",
    shortcutDismiss: "Dialog oder Menü schließen",
    shortcutConfirm: "Eingabe oder Befehl bestätigen",
    shortcutCustomHint: "Alle Kurzbefehle lassen sich in den Einstellungen anpassen.",

    assistantTitle: "KI-Assistent",
    assistantNewChat: "Neuer Chat",
    assistantThreads: "Unterhaltungen",
    assistantNoThreads: "Noch keine Unterhaltungen.",
    assistantClearChat: "Leeren",
    assistantDeleteChat: "Unterhaltung löschen",
    assistantRenameChat: "Unterhaltung umbenennen",
    assistantSettings: "Modell & API",
    assistantHideSettings: "Einstellungen ausblenden",
    assistantEmptyTitle: "Evoury KI-Assistent",
    assistantEmptyDesc: "Lokale Modelle (Ollama, LM Studio, vLLM, Atomic Chat) oder Cloud-APIs (OpenAI, Claude, Gemini, Grok, DeepSeek, OpenRouter) mit vollem MCP-Werkzeugzugriff verbinden.",
    assistantPlaceholder: "Fragen zu Assets, Lizenzen, Duplikaten, Notizen oder Aufgaben...",
    assistantSend: "Senden",
    assistantStop: "Stopp",
    assistantProvider: "Anbieter",
    assistantGroupLocal: "Lokale Server",
    assistantGroupCloud: "Cloud-APIs",
    assistantGroupCustom: "Eigener Endpunkt",
    assistantProtocol: "Protokoll",
    assistantBaseUrl: "Basis-URL",
    assistantModel: "Modell",
    assistantApiKey: "API-Schlüssel",
    assistantApiKeyPlaceholder: "Optional für lokal oder Server-Key",
    assistantYou: "Du",
    assistantToolOutput: "Ausgabe",
    assistantRememberKey: "Schlüssel in diesem Browser merken",
    assistantRememberKeyNote: "Standardmäßig aus (nur Sitzungsspeicher). Wird niemals im Code gespeichert.",
    assistantTemperature: "Temperatur",
    assistantTopP: "Top P",
    assistantMaxTokens: "Max. Token",
    assistantSystemPrompt: "System-Prompt",
    assistantToolsHeading: "MCP-Werkzeugaufrufe",
    assistantEnableTools: "18 Evoury MCP-Werkzeuge aktivieren",
    assistantMaxToolSteps: "Max. Werkzeugschritte",
    assistantRequireConfirm: "Ändernde Werkzeuge vor Ausführung bestätigen",
    assistantBudgetHeading: "Token- & Kostenbudget",
    assistantSessionBudget: "Sitzungslimit (USD)",
    assistantInputCost: "Eingabe $/1M Token",
    assistantOutputCost: "Ausgabe $/1M Token",
    assistantSpent: "Verbraucht",
    assistantTokens: "Token",
    assistantBudgetExceeded: "Sitzungsbudget erreicht. Limit in Modell & API erhöhen, um fortzufahren.",
    assistantApproveTool: "Freigeben",
    assistantDenyTool: "Ablehnen",
    assistantToolPending: "Wartet auf Freigabe",
    assistantToolDone: "Abgeschlossen",
    assistantToolDenied: "Abgelehnt",
    assistantToolError: "Fehlgeschlagen",
    assistantCopy: "Kopieren",
    assistantCopied: "Kopiert",
    assistantRetry: "Erneut versuchen",
    assistantStarterStats: "Speicherplatz und Integrität zusammenfassen",
    assistantStarterDupes: "Duplikate und belegten Speicher finden",
    assistantStarterFonts: "Archive mit Roboto.ttf suchen",
    assistantStarterPlan: "Kaelovun-Testlauf planen",
    assistantLocalHint: "Verbindet sich direkt aus dem Browser oder Desktop mit dem lokalen Server.",
    assistantCloudHint: "Über den Evoury HTTPS-Proxy mit Host-Allowlist geleitet.",

    notesSearchPlaceholder: "Notizen suchen...",
    notesNew: "Neue Notiz",
    notesUntitled: "Unbenannte Notiz",
    notesEmptyPreview: "Leere Notiz",
    notesNoMatch: "Keine Notizen für diesen Filter.",
    notesEmptyEditor: "Eine Notiz auswählen oder neu anlegen.",
    notesCatAll: "Alle",
    notesCatGeneral: "Allgemein",
    notesCatBrief: "Briefing",
    notesCatDirection: "Art Direction",
    notesCatLicense: "Lizenz",
    notesNoAsset: "Kein Asset verknüpft",
    notesNoProject: "Kein Projekt verknüpft",
    notesOpenAsset: "Asset öffnen",
    notesUpdated: "Aktualisiert",
    notesTitlePlaceholder: "Titel",
    notesBodyPlaceholder: "Briefings, Kundenfeedback, Druckvorgaben oder Lizenzhinweise schreiben...",

    tasksTitle: "Aufgaben",
    tasksSubtitle: "Archiv-Reparaturen, Lizenzprüfungen und Liefer-Nachverfolgung.",
    tasksOpen: "offen",
    tasksDone: "erledigt",
    tasksAll: "alle",
    tasksNewPlaceholder: "Neue Aufgabe...",
    tasksPriorityHigh: "Hohe Priorität",
    tasksPriorityNormal: "Normale Priorität",
    tasksPriorityLow: "Niedrige Priorität",
    tasksLinkAsset: "Asset verknüpfen",
    tasksLinkProject: "Projekt verknüpfen",
    tasksClearCompleted: "Erledigte löschen",
    tasksEmpty: "Keine Aufgaben in dieser Ansicht.",
    tasksDuePrefix: "Fällig",

    kaelovunSubtitle: "Eingangswarteschlange, Testplanung, Prüfung und Sidecar-Manifeste.",
    kaelovunHealth: "Status",
    kaelovunDryRun: "Testlauf",
    kaelovunVerify: "Prüfen",
    kaelovunStandalone: "Eigenständig",
    kaelovunPipeline: "Pipeline",
    kaelovunCancel: "Abbrechen",
    kaelovunProcessed: "Verarbeitet",
    kaelovunFailed: "Fehlgeschlagen",
    kaelovunSkipped: "Übersprungen",
    kaelovunWarnings: "Warnungen",
    kaelovunInboxTitle: "_Inbox-Warteschlange",
    kaelovunAutoWatch: "_Inbox überwachen",
    kaelovunDropTitle: "Dateien oder Ordner (inklusive Unterordner) zum Scannen und Verarbeiten hier ablegen",
    kaelovunBrowse: "Dateien wählen",
    kaelovunBrowseFolder: "Ordner scannen",
    kaelovunProcessNext: "Nächstes verarbeiten",
    kaelovunProcessAll: "Alle verarbeiten",
    kaelovunColFile: "Datei",
    kaelovunColType: "Typ",
    kaelovunColSize: "Größe",
    kaelovunColStatus: "Status",
    kaelovunColAction: "Aktion",
    kaelovunInboxEmpty: "_Inbox ist leer.",
    kaelovunIngest: "Importieren",
    kaelovunProfileTitle: "Archivprofil",
    kaelovunEngine: "Engine",
    kaelovunTargetFormat: "Zielformat",
    kaelovunCompression: "Kompression",
    kaelovunVerification: "Prüfung",
    kaelovunWriteSidecar: ".kaelovun.json-Sidecar schreiben",
    kaelovunInteractiveNaming: "Interaktiver Benennungsdialog",
    kaelovunReachability: "Engine-Erreichbarkeit",
    kaelovunReady: "Bereit",
    kaelovunStandby: "Bereitschaft",
    kaelovunEventLog: "Ereignisprotokoll (kaelovun-cli --json)",
    kaelovunNoEvents: "Noch keine Ereignisse.",
    kaelovunPause: "Warteschlange pausieren",
    kaelovunResume: "Warteschlange fortsetzen",
    kaelovunQueuePaused: "Warteschlange pausiert nach dem aktuellen Archiv",
    kaelovunResumeFailed: "Fehlgeschlagene fortsetzen",
    kaelovunConvertArchives: "Archive konvertieren",
    kaelovunSettingsReset: "Einstellungen zurücksetzen",
    kaelovunSettingsBasic: "Archivprofil",
    kaelovunSettingsAdvanced: "Komprimierung, Sicherheit und Werkzeuge",
    kaelovunSolid: "Solid-Modus",
    kaelovunSolidSolid: "Solid",
    kaelovunSolidType: "Nach Typ gruppieren",
    kaelovunSolidOff: "Aus",
    kaelovunDictMb: "Wörterbuch (MB)",
    kaelovunRecoveryPct: "Wiederherstellungsdaten (%)",
    kaelovunThreads: "Threads (0 = automatisch)",
    kaelovunStorePrecompressed: "Bereits komprimierte Dateien speichern",
    kaelovunTestArchive: "Archiv nach Erstellung testen",
    kaelovunExportPreviews: "Vorschauen und Miniaturbilder exportieren",
    kaelovunMaxExtractGb: "Entpacklimit (GB)",
    kaelovunMaxRatio: "Maximales Entpackverhältnis",
    kaelovunRatioFloorMb: "Verhältnis-Untergrenze (MB)",
    kaelovunMaxFiles: "Maximale Dateien pro Archiv",
    kaelovunSevenzipPath: "7-Zip-Pfad",
    kaelovunSevenzipPlaceholder: "Leer lassen für automatische Erkennung",
    kaelovunWorkspacePath: "Arbeitsordner",
    kaelovunWorkspacePlaceholder: "Leer lassen für den System-Temp-Ordner",
    kaelovunAfterConvert: "Nach der Konvertierung",
    kaelovunAfterKeep: "Original behalten",
    kaelovunAfterRecycle: "Original in den Papierkorb verschieben",
    kaelovunNamingMode: "Benennungsmodus",
    kaelovunNamingManual: "Manuell",
    kaelovunNamingAutomation: "Automatisch",
    kaelovunKeepOriginal: "Original nach der Konvertierung behalten",
    kaelovunNoCleanup: "Temporäre Arbeitsdateien behalten",
    kaelovunNoCleanupHint: "Debug-Option: lässt entpackte Temp-Dateien zur Prüfung liegen.",
    kaelovunRevealNone: "Noch kein Archiv zum Anzeigen vorhanden.",
    kaelovunResumeNone: "Keine unvollständigen Vorgänge aus der letzten Sitzung",
    kaelovunReportsTitle: "Archivberichte",
    kaelovunNoReports: "Noch keine Archivberichte.",
    kaelovunReportCopy: "Kopieren",
    kaelovunReportCopyLatest: "Letzten Bericht kopieren",
    kaelovunRevealArchive: "Archiv anzeigen",
    kaelovunClearReports: "Leeren",
    kaelovunCopyFailed: "Bericht konnte nicht in die Zwischenablage kopiert werden.",

    convertTitle: "Archive konvertieren",
    convertSubtitle: "Archive oder Ordner mit Zielformat, Komprimierung und Originalbehandlung aus den Archiveinstellungen konvertieren.",
    convertInputsLabel: "Zu konvertierende Archive und Ordner",
    convertAddFiles: "Archive hinzufügen",
    convertAddFolder: "Ordner hinzufügen",
    convertClear: "Liste leeren",
    convertRemove: "Entfernen",
    convertEmpty: "Noch keine Archive oder Ordner hinzugefügt. Hier ablegen oder Schaltflächen verwenden.",
    convertTarget: "Zielformat",
    convertLevel: "Komprimierung",
    convertOriginal: "Originaldateien",
    convertOutputDir: "Ausgabeordner",
    convertOutputDirPlaceholder: "Leer lassen, um neben jedem Archiv zu schreiben",
    convertPassword: "Passwort",
    convertOnlyIfSmaller: "Konvertierung nur behalten, wenn kleiner",
    convertRecursive: "Unterordner einbeziehen",
    convertParanoid: "Paranoide Prüfung",
    convertPreview: "Vorschau",
    convertRun: "Konvertieren",
    convertStop: "Stoppen",
    convertClose: "Schließen",
    convertRecycleWarning: "Die Originaldateien werden nach erfolgreicher Konvertierung in den Papierkorb verschoben.",
    convertRecycleConfirm: "Bestätigen und konvertieren",
    convertRecycleCancel: "Zurück",
    convertNoInputs: "Mindestens ein Archiv oder einen Ordner hinzufügen.",
    convertResults: "Ergebnisse",
    convertNoResults: "Noch keine Konvertierungsergebnisse.",
    convertScanSettingsHint: "Ziel, Stufe und Originalbehandlung werden aus den Archiveinstellungen gelesen.",

    dupsSubtitle: "Exakte Kopien, überlappende Pakete und gemeinsame eingebettete Dateien.",
    dupsUndoLast: "Letzte Bereinigung rückgängig",
    dupsAll: "Alle",
    dupsExact: "Exakt",
    dupsOverlap: "Überlappend",
    dupsShared: "Geteilt",
    dupsKeep: "Behalten",
    dupsPrefer7z: "7z bevorzugen",
    dupsSmallest: "Kleinstes",
    dupsNewest: "Neuestes",
    dupsMergeMeta: "Metadaten zusammenführen",
    dupsReclaimable: "Freigebbar",
    dupsEmpty: "Keine Duplikatgruppen für diesen Filter.",
    dupsKeepAndRecycle: "Behalten & Papierkorb",
    dupsInspect: "Prüfen",
    dupsNoTags: "keine Tags",
    dupsStars: "Sterne",

    healthTitle: "Mediathek-Status & Integrität",
    healthSubtitle: "Geplante Bit-Rot-Prüfungen über kaelovun-cli --verify-only, Split-Volumen und Sidecar-Checks.",
    healthRunSweep: "Integritätsprüfung starten",
    healthVerified: "Geprüfte Archive",
    healthFlagged: "Markiert / Ungeprüft",
    healthMissingSidecar: "Fehlende Sidecars",
    healthSplitSets: "Split-Archiv-Sets",
    healthScheduleTitle: "Zeitplan für Leerlaufprüfung",
    healthScheduleDesc: "Prüft CRC32 im Leerlauf und speichert last_verified_at je Archiv.",
    healthManual: "Nur manuell",
    health24h: "Alle 24 Stunden",
    healthWeekly: "Wöchentlich",
    healthMonthly: "Monatlich",
    healthColPackage: "Paket",
    healthColStatus: "Status",
    healthColSidecar: "Sidecar",
    healthColSize: "Größe",
    healthColLastVerified: "Zuletzt geprüft",
    healthColActions: "Aktionen",
    healthPresent: "Vorhanden",
    healthMissing: "Fehlt",
    healthNever: "Nie",
    healthBuildSidecar: "Sidecar erstellen",

    fontsTitle: "Schriften & Lizenzprüfung",
    fontsSubtitle: "Aus Kaelovun LICENSE_DOC-Klassifizierungen und eingebetteten Schriftdateien zusammengestellt.",
    fontsCommercialOk: "Kommerziell nutzbar",
    fontsMissingLicense: "Fehlende Lizenz",
    fontsUniqueEmbedded: "Einzigartige Schriften",
    fontsAuditHeading: "Paket-Lizenzprüfung",
    fontsInventoryHeading: "Alle eingebetteten Schriften",
    fontsColPackage: "Paket",
    fontsColTier: "Stufe",
    fontsColFile: "Lizenzdatei",
    fontsColSummary: "Zusammenfassung",
    fontsColFontFile: "Schriftdatei",
    fontsColFamily: "Familie",
    fontsColFormat: "Format",
    fontsColSize: "Größe",
    fontsColPackages: "Pakete",
    fontsNoneDetected: "Nicht erkannt",

    autoTitle: "Automation, Plugins & Arbeitsbereiche",
    autoSubtitle: "Steuerung für Pipelines, Makros, Metadaten-Vorlagen, Plugins, Presets, Kurzbefehle und Protokoll.",
    autoTabPipelines: "Pipelines",
    autoTabMacros: "Makros",
    autoTabTemplates: "Vorlagen",
    autoTabPlugins: "Plugins",
    autoTabWorkstations: "Arbeitsbereiche & Tasten",
    autoTabActivity: "Aktivitätsprotokoll",
    autoMacroName: "Makroname",
    autoStepAction: "Aktion",
    autoParameter: "Parameter",
    autoSaveMacro: "Makro speichern",
    autoRun: "Ausführen",
    autoApplySelected: "Auf Auswahl anwenden",
    autoEnabled: "Aktiv",
    autoDisabled: "Inaktiv",
    autoWorkstationPresets: "Arbeitsbereich-Vorlagen",
    autoApply: "Anwenden",

    cmdPlaceholder: "Befehle, Engines oder Assets suchen...",
    cmdEmpty: "Keine passenden Befehle.",
    cmdGroupNav: "Navigation",
    cmdGroupEngines: "Engines",
    cmdGroupActions: "Aktionen",
    cmdGroupSearch: "Schnellsuche",

    namingTitle: "Paket vor der Archivierung benennen",
    namingPaused: "Pausiert bei",
    namingFinalName: "Endgültiger Archivname",
    namingEntries: "Erkannte Einträge",
    namingCancel: "Abbrechen",
    namingSkip: "Später",
    namingUseDefaultsRest: "Standardnamen für den Rest",
    namingConfirm: "Bestätigen & archivieren",
    namingHistoryHint: "Pfeil hoch und runter rufen gespeicherte Namen auf. Tab vervollständigt ein Präfix.",

    viewerPreview: "Vorschau",
    viewerNoPreview: "Keine Vorschau verfügbar",
    viewerArchive: "Archiv",
    viewerContactSheet: "Kontaktbogen",
    viewerModel3d: "3D-Modell",
    viewerFont: "Schriftprobe",
    viewerCode: "Code / Lizenz",
    viewerVerify: "Prüfen",
    viewerConvert: "Kleinstes Format",
    viewerContents: "Inhalt",
    viewerFilterEntries: "Archiveinträge filtern...",
    viewerPeek: "Einsehen",
    viewerExtract: "Entpacken",
    viewerClosePeek: "Schließen",
    viewerCompare: "Vergleichen",
    viewerSplitSlider: "Schieberegler",
    viewerSideBySide: "Nebeneinander",
    viewerDiffOverlay: "Differenz",
    viewerWireframe: "Drahtgitter",
    viewerShaded: "Schattiert",
    viewerReset: "Zurücksetzen",
    viewerLoadFont: "TTF/OTF/WOFF2 laden",
    viewerCloseViewer: "Ansicht schließen",
    viewerPrevPackage: "Vorheriges Paket",
    viewerNextPackage: "Nächstes Paket",
    viewerCloseCompare: "Vergleich schließen",
    viewerSplitSliderPos: "Position des Trennschiebers",
    viewerFontPreviewLabel: "Vorschautext für Schriftprobe",
    viewerLoadedFontFace: "Live-Schrift geladen aus",
    viewerColPath: "Pfad",
    viewerColCategory: "Kategorie",
    viewerColSize: "Größe",
    viewerColCrc32: "CRC32",
    viewerColAction: "Aktion",

    engineHintLookForge: "Farbe & .cube-LUTs",
    engineHintTypeVault: "Schriftverwaltung",
    engineHintOrbitRender: "3D-Drehteller",
    engineHintRightsGuard: "Lizenzmatrix",
    engineHintShipPack: "Lieferpaket",
    engineHintMindIndex: "Semantische Suche",
    enginesAriaLabel: "Partner-Engines",

    lookforgeSubtitle: "3D-.cube-LUT-Grading, Farbpaletten-Extraktion, CMYK-Gamut-Prüfung und PNG-Kontaktbögen.",
    lookforgeLoadLut: ".cube-LUT laden",
    lookforgeContactSheet: "Kontaktbogen",
    lookforgeSelectAsset: "Asset für LookForge wählen",
    lookforgeLutStrength: "LUT-Stärke",
    lookforgePresetsHeading: "3D-LUT-Vorlagen",
    lookforgeCustomPrefix: "Eigenes",
    lookforgeLutLoaded: "3D-LUT geladen",
    lookforgePaletteHeading: "Farbpalette & CMYK-Gamut",
    lookforgeSafeCmyk: "Sichere CMYK-Druckabdeckung",
    lookforgeGamutChromaWarn: "Stark gesättigter RGB-Ton kann im gestrichenen CMYK-Druck stumpf wirken.",
    lookforgeGamutTacWarn: "Gesamtfarbauftrag überschreitet das Limit von 300% TAC.",
    lookforgeLutInvalid: "Ungültige .cube-3D-LUT-Datei",
    lookforgeLutToastLoaded: "LUT geladen",
    lookforgeSheetDownloaded: "LookForge-Kontaktbogen als PNG heruntergeladen",
    lookforgePresetNeutralName: "Studio Neutral",
    lookforgePresetNeutralDesc: "Identitäts-3D-LUT (keine Farbverschiebung)",
    lookforgePresetWarmName: "Warmer Editorial-Film",
    lookforgePresetWarmDesc: "Weiche Elfenbein-Lichter, warme Mitten, angehobene Tiefen",
    lookforgePresetCoolName: "Kühler Architekturschiefer",
    lookforgePresetCoolDesc: "Gedämpfte Sättigung mit klaren Stahlblau-Schatten",
    lookforgePresetMatteName: "Druck-Matt 2383",
    lookforgePresetMatteDesc: "Klassische Druckemulation mit sanften Petrol-Tiefen",

    typevaultSubtitle: "OpenType/Variable-Font-Tabellenprüfung, projektbezogene Aktivierung und Lizenzkontrolle.",
    typevaultInspectBtn: "TTF / OTF prüfen",
    typevaultParseError: "SFNT-Schriftheader konnte nicht gelesen werden",
    typevaultParsedToast: "Analysiert",
    typevaultTablesLabel: "SFNT-Tabellen",
    typevaultVariableFont: "Variable Schrift",
    typevaultAxesSuffix: "Achsen",
    typevaultYes: "Ja",
    typevaultStatic: "Statisch",
    typevaultKerning: "Unterschneidung / GPOS",
    typevaultPresent: "Vorhanden",
    typevaultNotDetected: "Nicht erkannt",
    typevaultScripts: "Schriftsysteme",
    typevaultTablesPrefix: "Tabellen",
    typevaultEmbeddedHeading: "Eingebettete Mediathek-Schriften",
    typevaultActiveScope: "Aktiv für Projekt:",
    typevaultScopeAria: "Projektbereich für Schriftaktivierung",
    typevaultColFont: "Schrift",
    typevaultColFormat: "Format",
    typevaultColSize: "Größe",
    typevaultColLicense: "Lizenzstatus",
    typevaultColActivation: "Projektaktivierung",
    typevaultPacksSuffix: "Paket(e)",
    typevaultActiveInProject: "Im Projekt aktiv",
    typevaultActivate: "Aktivieren",
    typevaultConflictBlocked: "In einem Privatlizenz-Paket enthalten, kommerzielles Upgrade erforderlich.",
    typevaultConflictWarn: "Mindestens ein Paket mit dieser Schrift hat kein geprüftes Lizenzdokument.",
    typevaultConflictOk: "Kommerzielle / OFL-Freigabe in allen referenzierenden Paketen bestätigt.",

    orbitSubtitle: "Interaktiver .OBJ-, .glTF- und .GLB-Drehteller, Drahtgitterprüfung, Materialprüfung und PNG-Schnappschüsse.",
    orbitLoadObj: ".OBJ / .glTF / .GLB laden",
    orbitSnapshotBtn: "PNG speichern",
    orbitSnapshotSaved: "OrbitRender-PNG-Schnappschuss gespeichert",
    orbitShaded: "Schattiert",
    orbitWireframe: "Drahtgitter",
    orbitPause: "Drehung pausieren",
    orbitSpin: "360° drehen",
    orbitYaw: "Drehung",
    orbitTilt: "Neigung",
    orbitVertices: "Vertices",
    orbitFaces: "Flächen",
    orbitNormals: "Normalen",
    orbitUvs: "UV-Koordinaten",
    orbitBounds: "Grenzen",
    orbitMissingMtl: "Materialnamen ohne angehängte .mtl-Texturbibliothek referenziert.",
    orbitDesktopHint: "Der Desktop-Sidecar erweitert diese Ansicht um Headless-Blender-Renders für .glb, .fbx und .blend.",

    rightsSubtitle: "Projekt-Lizenzfreigabematrix und SHA-256-Manifest-Export (HTML/PDF oder JSON).",
    rightsExportHtmlBtn: "Signiertes Manifest (PDF/HTML)",
    rightsExportHtmlToast: "Signiertes HTML-Manifest exportiert (Drucken als PDF)",
    rightsExportJsonToast: "Signierte JSON-Lizenzmatrix exportiert",
    rightsProjectScope: "Projektbereich",
    rightsScopeAria: "Freigabebereich",
    rightsFullVault: "Gesamte Mediathek",
    rightsSignedBy: "Signiert von",
    rightsSignerAria: "Name des Unterzeichners",
    rightsCommercialSuffix: "kommerziell",
    rightsReviewSuffix: "prüfen",
    rightsBlockedSuffix: "gesperrt",
    rightsLastHash: "Letzter Export SHA-256",
    rightsColPackage: "Paket",
    rightsColTier: "Stufe",
    rightsColLicenseDoc: "Lizenzdok.",
    rightsColFonts: "Schriften",
    rightsColNote: "Freigabehinweis",
    rightsNone: "Keine",
    rightsTierCommercial: "Kommerziell",
    rightsTierAttribution: "Namensnennung",
    rightsTierPersonal: "Privat",
    rightsTierMissing: "Fehlt",
    rightsTierUnknown: "Unbekannt",
    rightsStatusCleared: "Freigegeben",
    rightsStatusReview: "Prüfung",
    rightsStatusBlocked: "Gesperrt",
    rightsSignerDefault: "Studioleitung",
    rightsNoteCommercial: "Für kommerzielle Nutzung freigegeben",
    rightsNoteAttribution: "Urheberhinweis in Kundendaten aufnehmen",
    rightsNotePersonal: "Für Kundenlieferung gesperrt; Lizenz erweitern",
    rightsNoteMissing: "Vor Übergabe LICENSE/EULA-Dokument beifügen",
    rightsNoteUnknown: "Manuelle rechtliche Prüfung empfohlen",

    shipSubtitle: "Lieferpaket-Struktur, geordnete Schriften, Webgalerie-HTML und SHA-256-Prüfsummen.",
    shipExportGallery: "Liefergalerie exportieren",
    shipSumsToast: "SHA256SUMS.txt heruntergeladen",
    shipGalleryToast: "Kunden-Webgalerie HTML heruntergeladen",
    shipBundleName: "Paketname",
    shipBundleNameAria: "Name des Lieferpakets",
    shipSource: "Quelle",
    shipSourceAria: "Lieferquelle",
    shipProjectBasket: "Projektkorb",
    shipFullVault: "Gesamte Mediathek",
    shipPackagesUnit: "Pakete",
    shipFontsUnit: "Schriften",
    shipEmptyBasket: "Dein Korb ist leer. Wähle oben ein Projekt oder füge Assets zum Korb hinzu.",
    shipLayoutPreview: "Ordnerstruktur-Vorschau",
    shipWebGalleryHint: "(Webgalerie)",
    shipRemove: "Entfernen",
    shipChecksumHeading: "Echtes SHA-256-Prüfsummen-Manifest",

    mindSubtitle: "Offline-Suche über dominante Farben, Schlagwörter, Notizen und Archivinhalte.",
    mindPlaceholder: "Beschreibe, was du suchst (z. B. minimale Terrakotta-Verpackung bei weichem Tageslicht)...",
    mindSearchAria: "Semantische Bildsuchanfrage",
    mindEmpty: "Noch keine passenden Konzepte. Kombiniere Farbwörter (terracotta, cream, charcoal, brass) mit Motiven (packaging, poster, lamp, texture).",
    mindMatchPct: "Treffer",
    mindOpen: "Öffnen",
    mindMatchedPrefix: "Passend",

    sc_cmd_palette: "Befehlspalette öffnen",
    sc_focus_search: "Archivsuche fokussieren",
    sc_open_library: "Zur Mediathek",
    sc_open_assistant: "Zum KI-Assistenten",
    sc_open_notes: "Zu den Notizen",
    sc_open_tasks: "Zu den Aufgaben",
    sc_open_kaelovun: "Kaelovun-Pipeline öffnen",
    sc_open_engines: "Zu den Engines",
    sc_open_tools: "Zu den Werkzeugen",
    sc_open_settings: "Einstellungen öffnen",
    sc_open_shortcuts: "Tastenkürzel anzeigen",
    sc_toggle_sidebar: "Seitenleiste umschalten",
    sc_toggle_inspector: "Inspektor umschalten",
    sc_open_about: "Über Evoury",
    sc_page_next: "Nächste Seite",
    sc_page_prev: "Vorherige Seite",
    sc_quick_look: "Schnellvorschau / Ansicht",
    sc_compare_versions: "Gestapelte Versionen vergleichen",
    sc_open_archive: "Archiv in Standard-App ?ffnen",
    sc_open_stack_archives: "Alle Stapelarchive ?ffnen",
    sc_slide_prev: "Vorherige Stapel-Folie",
    sc_slide_next: "Nächste Stapel-Folie",
    sc_toggle_favorite: "Favorit umschalten",
    sc_trash_selected: "In Papierkorb verschieben",
    sc_undo: "Letzte Aktion rückgängig",
    sc_redo: "Letzte Aktion wiederholen",
    sc_redo_alt: "Wiederholen (Alternativ)",

    colorSlate: "Schiefer",
    colorCharcoal: "Anthrazit",
    colorTeal: "Petrol",
    colorTerracotta: "Terrakotta",
    colorBrass: "Messing",
    colorTravertine: "Travertin",

    ariaPrimaryNav: "Hauptnavigation",
    ariaFilterSidebar: "Mediatheken, Projekte und Schlagwörter filtern",
    ariaClearSidebarFilter: "Seitenleisten-Filter löschen",
    ariaAddCollection: "Sammlung hinzufügen",
    ariaAddProject: "Projekt hinzufügen",
    ariaViewMode: "Ansichtsmodus",
    ariaGridView: "Rasteransicht",
    ariaListView: "Listenansicht",
    ariaStackVersions: "Versionen stapeln",
    ariaToolsTabs: "Werkzeuge",
    ariaSearchLibrary: "Mediathek und Archivinhalte durchsuchen",
    ariaClearSearch: "Suche löschen",
    ariaOpenCmdPalette: "Befehlspalette öffnen",
    ariaToggleInspector: "Inspektor umschalten",
    ariaCloseInspector: "Inspektor schließen",
    ariaBrowseContents: "Archivinhalt durchsuchen",
    ariaVerifyIntegrity: "Archivintegrität prüfen",
    ariaRegeneratePreview: "Vorschau neu erstellen",
    ariaAddFavorite: "Zu Favoriten hinzufügen",
    ariaRemoveFavorite: "Aus Favoriten entfernen",
    ariaRating: "Bewertung",
    ariaSetCover: "Als Titelbild setzen",
    ariaUnstackVersion: "Aus Stapel lösen",
    ariaLinkVersion: "Anderes Asset als Version verknüpfen",
    ariaAssetNotes: "Asset-Notizen",
    ariaColorFilter: "Farbfilter",
    ariaClearSimilar: "Ähnlichkeitsfilter löschen",
    ariaSortAssets: "Assets sortieren",
    ariaThumbSize: "Miniaturgröße im Raster",
    ariaClearSelection: "Auswahl aufheben",
    ariaCloseAbout: "Über-Dialog schließen",

    kaelovunEngineAdobe: "Adobe (COM + JSX)",
    kaelovunEngineAffinity: "Affinity (MCP)",
    kaelovunLevelBest: "Beste",
    kaelovunLevelNormal: "Normal",
    kaelovunLevelFast: "Schnell",
    kaelovunVerifyParanoid: "Streng (CRC32)",
    kaelovunVerifyStandard: "Standard",
    kaelovunLaunchNotice: "In der Desktop-Tauri-App startet dies Kaelovun.exe eigenständig.",
    kaelovunAddedInbox: "Zu _Inbox hinzugefügt",

    assistantProtocolOpenAI: "OpenAI-kompatibel",
    assistantProtocolAnthropic: "Anthropic Messages",
    aboutLicenseName: "PolyForm Non-Commercial v1.0.0",

    toastSettingsExported: "Evoury- und Kaelovun-Einstellungen als JSON exportiert",
    toastClearedBasket: "Projektkorb geleert",
    toastExtracted: "Entpackt",
    toastRated: "Bewertet",
    toastRatingCleared: "gelöscht",
    toastStars: "Sterne",
    toastAddedTag: "Schlagwort hinzugefügt",
    toastRenamed: "Umbenannt",
    toastApplied: "Angewendet",
    toastMovedTrash: "In Papierkorb verschoben (Rückgängig verfügbar)",
    toastRestored: "Wiederhergestellt",
    toastUndid: "Rückgängig",
    toastRedid: "Wiederholt",
    toastStacked: "Gestapelt",
    toastUnstacked: "Entstapelt",
    toastStackedMany: "Versionen in einer Karte gestapelt",
    toastDeletedNote: "Notiz gelöscht",
    toastTaskAdded: "Aufgabe hinzugefügt",
    toastClearedTasks: "Erledigte Aufgaben entfernt",
    toastCreatedCollection: "Sammlung erstellt",
    toastCreatedProject: "Projekt erstellt",
    toastSavedSearch: "Suche gespeichert",
    toastLinkedAssets: "Assets verknüpft",
    toastRegisteredLibrary: "Mediathek registriert",
    toastScannedLibrary: "Mediathek gescannt",
    toastLibraryUpdated: "Mediathek aktualisiert",
    toastLibraryRemoved: "Mediathek entfernt",
    toastLibraryScanFailed: "Mediathek-Scan fehlgeschlagen",
    toastScanDesktopOnly: "Ordner scannen ist nur in der Desktop-App verfügbar",
    toastLibraryDuplicate: "Ein Ordner mit diesem Pfad ist bereits registriert",
    toastSelectAssetFirst: "Wähle zuerst mindestens ein Asset aus",
    toastRecordedMacro: "Makro gespeichert",
    toastHealthComplete: "Kaelovun-Systemprüfung abgeschlossen",
    toastDryRunReady: "Testlauf-Plan bereit. Keine Dateien geändert.",
    toastVerifiedCount: "Geprüft",
    toastConverted: "Konvertiert",
    toastRegeneratedPreview: "Vorschau aktualisiert",
    toastNoPreviewFound: "Keine Vorschau gefunden",
    toastNoInboxItems: "Keine Elemente in _Inbox",
    toastInboxPathMissing: "Kein lokaler Dateipfad für dieses _Inbox-Element. Datei zuerst in einen überwachten _Inbox-Ordner legen.",
    toastIngested: "Importiert",
    toastCancellingJob: "Kaelovun-Vorgang wird abgebrochen...",
    toastSettingsReset: "Kaelovun-Archiveinstellungen auf Standard zurückgesetzt",
    toastConvertPreviewDone: "Konvertierungsvorschau bereit",
    toastResumeDone: "Unvollständige Kaelovun-Vorgänge fortgesetzt",
    toastWorkspaceReset: "Arbeitsbereich zurückgesetzt. Mediathek und lokale Daten wurden gelöscht.",
    toastShortcutUpdated: "Kurzbefehl aktualisiert",
    toastOpenArchiveDesktopOnly: "Archive in der Standard-App zu ?ffnen ist nur in der Desktop-App verf?gbar",
    toastOpenArchiveFailed: "Archiv konnte nicht ge?ffnet werden",

    linkVersionSearchPlaceholder: "Assets suchen, um sie als Version zu verknüpfen...",
    linkVersionNoMatches: "Keine passenden Assets",

    extractPalette: "Palette extrahieren",
    extractPaletteHint: "Dominante Farben und visuellen Fingerabdruck aus dem Vorschaubild neu extrahieren",
    paletteExtracting: "Paletten werden extrahiert...",
    paletteEmptyHint: "Noch keine Palette vorhanden. Extrahiere sie aus dem Vorschaubild oder aktiviere die automatische Extraktion in den Einstellungen.",
    toastPaletteExtracted: "Farbpaletten extrahiert",
    toastNoPalettesFound: "Keine Vorschaubilder zur Palettenextraktion verfügbar",
    paletteIndexHeading: "Farbpaletten und visuelle Indexierung",
    paletteIndexHint: "Dominante Farben und visuelle Fingerabdrücke ermöglichen Farbsuche, ähnliche Assets und Versionserkennung.",
    extractAllPalettesAutomatically: "Alle Farbpaletten automatisch extrahieren",
    extractAllPalettesAutomaticallyHint: "Hält alle Assets im Hintergrund indexiert, einschließlich vorhandener Bibliothekseinträge und neu gescannter Dateien. Paletten werden pro Asset gespeichert.",
    extractAllPalettesNow: "Fehlende Paletten extrahieren",
    extractMissingPalettes: "Fehlende extrahieren",

    colorSearchTitle: "Farbsuche",
    colorSearchHint: "Tipp: Mit der Suche kombinieren über color:#A66544 oder color:#A66544~30 für eine eigene Delta-E-Toleranz.",
    colorPresetsLabel: "Vorlagenfarben",
    colorCustomLabel: "Eigene Farbe",
    colorHexPlaceholder: "#A66544",
    colorToleranceLabel: "Farbtoleranz",
    colorToleranceExact: "Exakt",
    colorToleranceClose: "Nah",
    colorToleranceBroad: "Breit",
    colorLibraryColors: "Farben in der Mediathek",
    ariaOpenColorSearch: "Farbsuche öffnen",
    ariaCloseColorSearch: "Farbsuche schließen",

    orbitLoaded: "Modell geladen",
    orbitParseFailed: "Nicht unterstützte oder leere 3D-Modelldatei",
  },
};

export function getStrings(lang: LanguageCode): TranslationStrings {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}

export function getShortcutActionLabel(id: string, fallback: string, t: TranslationStrings): string {
  const map: Record<string, string> = {
    cmd_palette: t.sc_cmd_palette,
    focus_search: t.sc_focus_search,
    open_library: t.sc_open_library,
    open_assistant: t.sc_open_assistant,
    open_notes: t.sc_open_notes,
    open_tasks: t.sc_open_tasks,
    open_kaelovun: t.sc_open_kaelovun,
    open_engines: t.sc_open_engines,
    open_tools: t.sc_open_tools,
    open_settings: t.sc_open_settings,
    open_shortcuts: t.sc_open_shortcuts,
    toggle_sidebar: t.sc_toggle_sidebar,
    toggle_inspector: t.sc_toggle_inspector,
    open_about: t.sc_open_about,
    page_next: t.sc_page_next,
    page_prev: t.sc_page_prev,
    quick_look: t.sc_quick_look,
    open_archive: t.sc_open_archive,
    open_stack_archives: t.sc_open_stack_archives,
    compare_versions: t.sc_compare_versions,
    slide_prev: t.sc_slide_prev,
    slide_next: t.sc_slide_next,
    toggle_favorite: t.sc_toggle_favorite,
    trash_selected: t.sc_trash_selected,
    undo: t.sc_undo,
    redo: t.sc_redo,
    redo_alt: t.sc_redo_alt,
  };
  return map[id] ?? fallback;
}

export function getShortcutCategoryLabel(category: string, t: TranslationStrings): string {
  const map: Record<string, string> = {
    Navigation: t.shortcutsGroupNav,
    Viewer: t.shortcutsGroupViewer,
    Curation: t.shortcutsGroupCuration,
    Kaelovun: t.shortcutsGroupKaelovun,
  };
  return map[category] ?? category;
}
