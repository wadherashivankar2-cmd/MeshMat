/**
 * MeshMat Comprehensive Multilingual UI Dictionary & Localization Engine
 *
 * Full localized translations for English, Hindi, Spanish, German, French,
 * Portuguese, Arabic, Japanese, Korean, Bengali, Tamil, Telugu, Marathi,
 * Kannada, and full fallback for all 58 languages in the catalog.
 */

export type SupportedLanguage =
  | "English"
  | "Hindi"
  | "Spanish"
  | "German"
  | "French"
  | "Portuguese"
  | "Arabic"
  | "Japanese"
  | "Korean"
  | "Bengali"
  | "Tamil"
  | "Telugu"
  | "Marathi"
  | "Kannada"
  | string;

export interface TranslationDictionary {
  // Navigation
  navHome?: string;
  navSquad: string;
  navStruggles: string;
  navImprove: string;
  navTraining: string;
  navSimulate: string;
  navLeave: string;
  navSettings?: string;

  // Page titles
  titleHome?: string;
  titleSquad?: string;
  titleSimulate?: string;
  titleTraining?: string;
  titleImprove?: string;

  // Tabs
  tabSchedule?: string;
  tabToday?: string;
  tabUpcoming?: string;
  tabCompleted?: string;

  // Primary Buttons
  btnSimulatePlay?: string;
  btnMarkComplete?: string;
  btnSaveSession?: string;
  btnLogWeakness?: string;
  btnAddToPlan?: string;
  btnDone?: string;

  // Hero / Landing
  heroBadge: string;
  heroTitle1: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  countryDropdownLabel: string;
  languageDropdownLabel: string;
  launchDemoBtn: string;
  seeDemoProblemBtn: string;
  createTeamBtn: string;
  joinWithCodeBtn: string;

  // Workflow & Entry Cards
  stepArmbands?: string;
  stepManagers?: string;
  stepPathways?: string;
  createTeamDesc?: string;
  joinWithCodeDesc?: string;
  demoCardTitle?: string;
  demoCardDesc?: string;
  exploreSquadBtn?: string;
  activeManagerTitle?: string;
  runThisPlayBtn?: string;

  // Squad Pitch & Roster
  squadTitle: string;
  squadSubtitle: string;
  formation: string;
  captain: string;
  viceCaptain: string;
  startingXI: string;
  bench: string;
  saveFormation: string;
  addPlayer: string;
  significantFactor: string;

  // Simulate & Tactics
  simulateTitle: string;
  tacticalAdvisor: string;
  selectManager: string;
  playstyle: string;
  opponentShape: string;
  runSimulation: string;
  passProbability: string;
  dailyQueriesRemaining: string;
  askCoachPrompt: string;
  askCoachBtn: string;
  resetPitch: string;
  stepForward: string;
  stepBack: string;

  // Training Ground
  drillsTitle: string;
  actionBoard: string;
  tacticalPrinciples: string;
}

export const TRANSLATIONS: Record<string, TranslationDictionary> = {
  English: {
    navHome: "Home",
    navSquad: "Squad",
    navStruggles: "Struggles",
    navImprove: "Improve",
    navTraining: "Training",
    navSimulate: "Simulate",
    navLeave: "Leave",
    navSettings: "Settings",

    titleHome: "Home",
    titleSquad: "Squad Board",
    titleSimulate: "Match Simulator",
    titleTraining: "Training Ground",
    titleImprove: "Improve",

    tabSchedule: "Schedule",
    tabToday: "Today",
    tabUpcoming: "Upcoming",
    tabCompleted: "Completed",

    btnSimulatePlay: "Simulate Play",
    btnMarkComplete: "Mark Complete",
    btnSaveSession: "Save Session",
    btnLogWeakness: "Log Weakness",
    btnAddToPlan: "Add to Plan",
    btnDone: "Done",

    heroBadge: "GRAPH-POWERED MATCH INTELLIGENCE",
    heroTitle1: "Connected Football Intelligence &",
    heroTitleHighlight: "Tactical Simulator",
    heroSubtitle: "Graph intelligence mapping struggles into pitch fixes and passing lanes.",
    countryDropdownLabel: "Select Country / Continent",
    languageDropdownLabel: "Select Preferred Language",
    launchDemoBtn: "Launch Demo Team (MeshMat Squad)",
    seeDemoProblemBtn: "See Demo Team's Problem",
    createTeamBtn: "Create Team",
    joinWithCodeBtn: "Join with Code",

    stepArmbands: "Drag C/VC Armbands",
    stepManagers: "4 Tactical Managers",
    stepPathways: "Pick Tactical Pathways",
    createTeamDesc: "Independent squad with owner key.",
    joinWithCodeDesc: "Enter code from coach or captain.",
    demoCardTitle: "MeshMat Squad",
    demoCardDesc: "Instant access to World XI.",
    exploreSquadBtn: "Explore Squad",
    activeManagerTitle: "Active Manager Masterclass",
    runThisPlayBtn: "Run This Play on Pitch",

    squadTitle: "Tactical Pitch & Starting XI",
    squadSubtitle: "Drag slots, assign armbands, inspect chemistry.",
    formation: "Formation",
    captain: "Captain",
    viceCaptain: "Vice-Captain",
    startingXI: "Starting XI",
    bench: "Bench & Substitutes",
    saveFormation: "Save Formation",
    addPlayer: "Add Player",
    significantFactor: "Significant Factor",

    simulateTitle: "Tactical Match & Set-Piece Simulator",
    tacticalAdvisor: "Tactical Advisor & Masterclass",
    selectManager: "Select Tactical Manager",
    playstyle: "Playstyle System",
    opponentShape: "Opponent Block",
    runSimulation: "Run Simulation",
    passProbability: "Pass Completion",
    dailyQueriesRemaining: "Daily Coach Queries Remaining",
    askCoachPrompt: "Ask the coach for tactical guidance against this block...",
    askCoachBtn: "Get Masterclass Directives",
    resetPitch: "Reset Sequence",
    stepForward: "Next Step",
    stepBack: "Previous Step",

    drillsTitle: "Prescribed Training Drills",
    actionBoard: "Tactical Action Board",
    tacticalPrinciples: "Tactical Principles",
  },

  Hindi: {
    navHome: "होम",
    navSquad: "टीम दस्ता",
    navStruggles: "समस्याएं",
    navImprove: "सुधार",
    navTraining: "प्रशिक्षण",
    navSimulate: "सिम्युलेटर",
    navLeave: "बाहर निकलें",
    navSettings: "सेटिंग्स",

    titleHome: "होम",
    titleSquad: "टीम दस्ता",
    titleSimulate: "मैच सिम्युलेटर",
    titleTraining: "प्रशिक्षण मैदान",
    titleImprove: "सुधार",

    tabSchedule: "समय सारणी",
    tabToday: "आज",
    tabUpcoming: "आगामी",
    tabCompleted: "पूर्ण",

    btnSimulatePlay: "प्ले सिमुलेट करें",
    btnMarkComplete: "पूर्ण चिह्नित करें",
    btnSaveSession: "सत्र सहेजें",
    btnLogWeakness: "कमजोरी दर्ज करें",
    btnAddToPlan: "योजना में जोड़ें",
    btnDone: "संपन्न",

    heroBadge: "ग्राफ-संचालित फुटबॉल बुद्धिमत्ता",
    heroTitle1: "संबद्ध फुटबॉल बुद्धिमत्ता एवं",
    heroTitleHighlight: "रणनीतिक मैच सिम्युलेटर",
    heroSubtitle: "खिलाड़ी मैदान की समस्याएं दर्ज करते हैं। रिलेयट साइफ़र ग्राफ टीम की कमजोरी को हल करके सटीक पासिंग और अभ्यास में बदलता है।",
    countryDropdownLabel: "देश / महाद्वीप चुनें",
    languageDropdownLabel: "अपनी भाषा चुनें",
    launchDemoBtn: "डेमो टीम शुरू करें (मेशमैट वर्ल्ड XI)",
    seeDemoProblemBtn: "डेमो टीम की समस्या देखें",
    createTeamBtn: "नई टीम बनाएं",
    joinWithCodeBtn: "कोड से जुड़ें",

    squadTitle: "रणनीतिक पिच एवं शुरुआती 11 खिलाड़ी",
    squadSubtitle: "खिलाड़ियों को पिच पर खींचें, कप्तानी आर्मबैंड सौंपें और सामरिक तालमेल देखें।",
    formation: "फॉर्मेशन",
    captain: "कप्तान (C)",
    viceCaptain: "उपकप्तान (VC)",
    startingXI: "शुरुआती एकादश",
    bench: "अतिरिक्त स्थानापन्न (बेंच)",
    saveFormation: "फॉर्मेशन सहेजें",
    addPlayer: "खिलाड़ी जोड़ें",
    significantFactor: "मुख्य विशेषता",

    simulateTitle: "मैच और सेट-पीस रणनीतिक सिम्युलेटर",
    tacticalAdvisor: "रणनीतिक कोच और मास्टरक्लास",
    selectManager: "प्रबंधक (मैनेजर) चुनें",
    playstyle: "खेल शैली (प्लेस्टाइल)",
    opponentShape: "विपक्षी डिफेंसिव ब्लॉक",
    runSimulation: "सिम्युलेशन चलाएं",
    passProbability: "पास संभावना",
    dailyQueriesRemaining: "दैनिक कोच प्रश्न शेष",
    askCoachPrompt: "इस डिफेंसिव ब्लॉक के खिलाफ कोच से सामरिक सलाह पूछें...",
    askCoachBtn: "रणनीतिक निर्देश प्राप्त करें",
    resetPitch: "रीसेट करें",
    stepForward: "अगला कदम",
    stepBack: "पिछला कदम",

    drillsTitle: "निर्धारित फुटबॉल अभ्यास",
    actionBoard: "रणनीतिक एक्शन बोर्ड",
    tacticalPrinciples: "सामरिक सिद्धांत",
  },

  Spanish: {
    navHome: "Inicio",
    navSquad: "Plantilla",
    navStruggles: "Dificultades",
    navImprove: "Mejora",
    navTraining: "Entrenamiento",
    navSimulate: "Simulador",
    navLeave: "Salir",
    navSettings: "Ajustes",

    titleHome: "Inicio",
    titleSquad: "Plantilla",
    titleSimulate: "Simulador de Partido",
    titleTraining: "Campo de Entrenamiento",
    titleImprove: "Mejorar",

    tabSchedule: "Programar",
    tabToday: "Hoy",
    tabUpcoming: "Próximos",
    tabCompleted: "Completado",

    btnSimulatePlay: "Simular Jugada",
    btnMarkComplete: "Marcar Completado",
    btnSaveSession: "Guardar Sesión",
    btnLogWeakness: "Registrar Debilidad",
    btnAddToPlan: "Añadir al Plan",
    btnDone: "Listo",

    heroBadge: "INTELIGENCIA TÁCTICA BASADA EN GRAFOS",
    heroTitle1: "Inteligencia Táctica Conectada y",
    heroTitleHighlight: "Simulador de Partidos",
    heroSubtitle: "Los jugadores informan de sus problemas. El grafo Cypher de Relate transforma las disfunciones en ajustes visuales y ejercicios.",
    countryDropdownLabel: "Seleccionar País / Continente",
    languageDropdownLabel: "Idioma Preferido",
    launchDemoBtn: "Iniciar Equipo Demo (MeshMat Squad)",
    seeDemoProblemBtn: "Ver Problema del Equipo Demo",
    createTeamBtn: "Crear Equipo",
    joinWithCodeBtn: "Unirse con Código",

    stepArmbands: "Asignar brazaletes C/VC",
    stepManagers: "4 Entrenadores Tácticos",
    stepPathways: "Elegir Vías Tácticas",
    createTeamDesc: "Plantilla independiente con clave de propietario.",
    joinWithCodeDesc: "Introduce el código del entrenador o capitán.",
    demoCardTitle: "MeshMat Squad",
    demoCardDesc: "Acceso inmediato al World XI.",
    exploreSquadBtn: "Explorar Plantilla",
    activeManagerTitle: "Masterclass del Entrenador Activo",
    runThisPlayBtn: "Ejecutar jugada en el campo",

    squadTitle: "Campo Táctico y Once Inicial",
    squadSubtitle: "Arrastra jugadores, asigna brazaletes de capitán y analiza la química táctica.",
    formation: "Formación",
    captain: "Capitán",
    viceCaptain: "Subcapitán",
    startingXI: "Once Inicial",
    bench: "Banquillo",
    saveFormation: "Guardar Formación",
    addPlayer: "Añadir Jugador",
    significantFactor: "Factor Clave",

    simulateTitle: "Simulador Táctico y Balón Parado",
    tacticalAdvisor: "Asesor Táctico y Masterclass",
    selectManager: "Seleccionar Entrenador",
    playstyle: "Estilo de Juego",
    opponentShape: "Bloque Rival",
    runSimulation: "Ejecutar Simulación",
    passProbability: "Éxito de Pase",
    dailyQueriesRemaining: "Consultas Diarias Disponibles",
    askCoachPrompt: "Pide indicaciones tácticas al entrenador contra este bloque...",
    askCoachBtn: "Obtener Directrices",
    resetPitch: "Reiniciar",
    stepForward: "Paso Siguiente",
    stepBack: "Paso Anterior",

    drillsTitle: "Ejercicios Prescritos",
    actionBoard: "Tablero de Acciones",
    tacticalPrinciples: "Principios Tácticos",
  },

  German: {
    navHome: "Startseite",
    navSquad: "Kader",
    navStruggles: "Probleme",
    navImprove: "Verbessern",
    navTraining: "Training",
    navSimulate: "Simulator",
    navLeave: "Verlassen",
    navSettings: "Einstellungen",

    titleHome: "Startseite",
    titleSquad: "Kader",
    titleSimulate: "Spiel-Simulator",
    titleTraining: "Trainingsgelände",
    titleImprove: "Verbessern",

    tabSchedule: "Planen",
    tabToday: "Heute",
    tabUpcoming: "Demnächst",
    tabCompleted: "Erledigt",

    btnSimulatePlay: "Spiel simulieren",
    btnMarkComplete: "Als erledigt markieren",
    btnSaveSession: "Einheit speichern",
    btnLogWeakness: "Schwachstelle erfassen",
    btnAddToPlan: "Zum Plan hinzufügen",
    btnDone: "Fertig",

    heroBadge: "GRAPH-BASIERTE SPIELINTELLIGENZ",
    heroTitle1: "Vernetzte Fußball-Intelligenz &",
    heroTitleHighlight: "Taktik-Simulator",
    heroSubtitle: "Spieler melden Schwachstellen. Der Relate-Cypher-Graph wandelt Probleme in visuelle Spielfeld-Lösungen und Trainingsübungen um.",
    countryDropdownLabel: "Land / Kontinent auswählen",
    languageDropdownLabel: "Bevorzugte Sprache",
    launchDemoBtn: "Demo-Team starten (MeshMat Squad)",
    seeDemoProblemBtn: "Problem des Demo-Teams ansehen",
    createTeamBtn: "Team erstellen",
    joinWithCodeBtn: "Mit Code beitreten",

    stepArmbands: "Kapitänsbinden (C/VC) zuweisen",
    stepManagers: "4 Taktik-Trainer",
    stepPathways: "Taktische Passwege wählen",
    createTeamDesc: "Eigenständiger Kader mit Eigentümer-Schlüssel.",
    joinWithCodeDesc: "Code von Trainer oder Kapitän eingeben.",
    demoCardTitle: "MeshMat Weltauswahl (World XI)",
    demoCardDesc: "Sofortiger Zugang zur Weltauswahl.",
    exploreSquadBtn: "Kader erkunden",
    activeManagerTitle: "Aktive Trainer-Masterclass",
    runThisPlayBtn: "Diesen Spielzug ausführen",

    squadTitle: "Taktisches Spielfeld & Startelf",
    squadSubtitle: "Positioniere Spieler auf dem Feld, weise Kapitänsbinden zu und prüfe die Synergien.",
    formation: "Formation",
    captain: "Kapitän",
    viceCaptain: "Vize-Kapitän",
    startingXI: "Startelf",
    bench: "Ersatzbank",
    saveFormation: "Formation speichern",
    addPlayer: "Spieler hinzufügen",
    significantFactor: "Schlüsselfaktor",

    simulateTitle: "Match- & Standardsituation-Simulator",
    tacticalAdvisor: "Taktischer Berater & Masterclass",
    selectManager: "Trainer auswählen",
    playstyle: "Spielphilosophie",
    opponentShape: "Gegnerischer Block",
    runSimulation: "Simulation starten",
    passProbability: "Passwahrscheinlichkeit",
    dailyQueriesRemaining: "Verbleibende tägliche Trainer-Abfragen",
    askCoachPrompt: "Frage den Trainer nach taktischen Vorgaben gegen diesen Block...",
    askCoachBtn: "Anweisungen anfordern",
    resetPitch: "Zurücksetzen",
    stepForward: "Nächster Schritt",
    stepBack: "Vorheriger Schritt",

    drillsTitle: "Empfohlene Trainingsübungen",
    actionBoard: "Aktions-Board",
    tacticalPrinciples: "Taktische Prinzipien",
  },

  French: {
    navHome: "Accueil",
    navSquad: "Effectif",
    navStruggles: "Difficultés",
    navImprove: "Améliorer",
    navTraining: "Entraînement",
    navSimulate: "Simulateur",
    navLeave: "Quitter",
    navSettings: "Paramètres",

    titleHome: "Accueil",
    titleSquad: "Effectif",
    titleSimulate: "Simulateur de Match",
    titleTraining: "Terrain d'Entraînement",
    titleImprove: "Améliorer",

    tabSchedule: "Planifier",
    tabToday: "Aujourd'hui",
    tabUpcoming: "À venir",
    tabCompleted: "Terminé",

    btnSimulatePlay: "Simuler le Jeu",
    btnMarkComplete: "Marquer Terminé",
    btnSaveSession: "Enregistrer Séance",
    btnLogWeakness: "Enregistrer Faiblesse",
    btnAddToPlan: "Ajouter au Plan",
    btnDone: "Terminé",

    heroBadge: "INTELLIGENCE TACTIQUE PAR GRAPHES",
    heroTitle1: "Intelligence Tactique Connectée et",
    heroTitleHighlight: "Simulateur de Match",
    heroSubtitle: "Les joueurs signalent leurs difficultés. Le graphe Cypher transforme les faiblesses en ajustements visuels et séances d'entraînement.",
    countryDropdownLabel: "Sélectionner Pays / Continent",
    languageDropdownLabel: "Langue Préférée",
    launchDemoBtn: "Lancer l'Équipe Démo (MeshMat Squad)",
    seeDemoProblemBtn: "Voir le Problème de l'Équipe Démo",
    createTeamBtn: "Créer une Équipe",
    joinWithCodeBtn: "Rejoindre avec un Code",

    stepArmbands: "Attribuer les brassards C/VC",
    stepManagers: "4 Entraîneurs Tactiques",
    stepPathways: "Choisir les Voies Tactiques",
    createTeamDesc: "Équipe indépendante avec clé propriétaire.",
    joinWithCodeDesc: "Entrez le code de l'entraîneur ou capitaine.",
    demoCardTitle: "MeshMat Squad",
    demoCardDesc: "Accès instantané au World XI.",
    exploreSquadBtn: "Explorer l'Effectif",
    activeManagerTitle: "Masterclass de l'Entraîneur Actif",
    runThisPlayBtn: "Exécuter sur le terrain",

    squadTitle: "Terrain Tactique et Onze de Départ",
    squadSubtitle: "Positionnez les joueurs, attribuez les brassards de capitaine et examinez la chimie tactique.",
    formation: "Formation",
    captain: "Capitaine",
    viceCaptain: "Vice-Capitaine",
    startingXI: "Onze de Départ",
    bench: "Remplaçants",
    saveFormation: "Enregistrer la Formation",
    addPlayer: "Ajouter un Joueur",
    significantFactor: "Facteur Clé",

    simulateTitle: "Simulateur de Match et Coups de Pied Arrêtés",
    tacticalAdvisor: "Conseiller Tactique et Masterclass",
    selectManager: "Sélectionner l'Entraîneur",
    playstyle: "Style de Jeu",
    opponentShape: "Bloc Adverse",
    runSimulation: "Lancer la Simulation",
    passProbability: "Probabilité de Passe",
    dailyQueriesRemaining: "Requêtes Journalières Restantes",
    askCoachPrompt: "Demandez des conseils tactiques face à ce bloc adverse...",
    askCoachBtn: "Obtenir les Directives",
    resetPitch: "Réinitialiser",
    stepForward: "Étape Suivante",
    stepBack: "Étape Précédente",

    drillsTitle: "Exercices d'Entraînement",
    actionBoard: "Tableau d'Actions",
    tacticalPrinciples: "Principes Tactiques",
  },

  Portuguese: {
    navSquad: "Elenco",
    navStruggles: "Dificuldades",
    navImprove: "Melhorar",
    navTraining: "Treino",
    navSimulate: "Simulador",
    navLeave: "Sair",

    heroBadge: "INTELIGÊNCIA TÁTICA BASEADA EM GRAFOS",
    heroTitle1: "Inteligência Tática Conectada e",
    heroTitleHighlight: "Simulador de Partidas",
    heroSubtitle: "Os jogadores relatam dificuldades. O grafo Relate Cypher converte problemas em soluções táticas visuais e treinos.",
    countryDropdownLabel: "Selecionar País / Continente",
    languageDropdownLabel: "Idioma Preferido",
    launchDemoBtn: "Iniciar Time Demo (MeshMat Squad)",
    seeDemoProblemBtn: "Ver Problema do Time Demo",
    createTeamBtn: "Criar Equipe",
    joinWithCodeBtn: "Entrar com Código",

    squadTitle: "Campo Tático e Escalação Inicial",
    squadSubtitle: "Arraste os jogadores, defina a braçadeira de capitão e avalie a química da equipe.",
    formation: "Formação",
    captain: "Capitão",
    viceCaptain: "Vice-Capitão",
    startingXI: "Titulares (11)",
    bench: "Banco de Reservas",
    saveFormation: "Salvar Formação",
    addPlayer: "Adicionar Jogador",
    significantFactor: "Fator Chave",

    simulateTitle: "Simulador Tático e Bolas Paradas",
    tacticalAdvisor: "Consultor Tático e Masterclass",
    selectManager: "Selecionar Treinador",
    playstyle: "Estilo de Jogo",
    opponentShape: "Bloco Adversário",
    runSimulation: "Executar Simulação",
    passProbability: "Probabilidade de Passe",
    dailyQueriesRemaining: "Consultas Diárias Restantes",
    askCoachPrompt: "Peça orientações táticas ao treinador contra este bloco...",
    askCoachBtn: "Obter Diretrizes Táticas",
    resetPitch: "Reiniciar",
    stepForward: "Próximo Passo",
    stepBack: "Passo Anterior",

    drillsTitle: "Treinos Recomendados",
    actionBoard: "Quadro de Ações",
    tacticalPrinciples: "Princípios Táticos",
  },

  Arabic: {
    navSquad: "التشكيلة",
    navStruggles: "التحديات",
    navImprove: "تحسين",
    navTraining: "التدريب",
    navSimulate: "المحاكي",
    navLeave: "خروج",

    heroBadge: "ذكاء تكتيكي مدعوم بالرسم البياني",
    heroTitle1: "الذكاء التكتيكي المتصل و",
    heroTitleHighlight: "محاكي المباريات",
    heroSubtitle: "يسجل اللاعبون التحديات، ويقوم الرسم البياني بتحويل المشكلات إلى حلول تكتيكية وتمارين تدريبية عملية.",
    countryDropdownLabel: "اختر البلد / القارة",
    languageDropdownLabel: "اللغة المفضلة",
    launchDemoBtn: "بدء الفريق التجريبي (MeshMat Squad)",
    seeDemoProblemBtn: "عرض مشكلة الفريق التجريبي",
    createTeamBtn: "إنشاء فريق",
    joinWithCodeBtn: "الانضمام برمز",

    squadTitle: "الملعب التكتيكي والتشكيلة الأساسية",
    squadSubtitle: "حدد مواقع اللاعبين وشارات القيادة وتابع كيمياء الفريق التكتيكية.",
    formation: "التشكيل",
    captain: "القائد",
    viceCaptain: "نائب القائد",
    startingXI: "التشكيلة الأساسية",
    bench: "البدلاء",
    saveFormation: "حفظ التشكيل",
    addPlayer: "إضافة لاعب",
    significantFactor: "العامل المؤثر",

    simulateTitle: "محاكي المباريات والكرات الثابتة",
    tacticalAdvisor: "المستشار التكتيكي",
    selectManager: "اختر المدرب",
    playstyle: "أسلوب اللعب",
    opponentShape: "كتلة الخصم الدفاعية",
    runSimulation: "تشغيل المحاكاة",
    passProbability: "احتمالية التمرير",
    dailyQueriesRemaining: "الاستفسارات اليومية المتبقية",
    askCoachPrompt: "اطلب توجيهات تكتيكية لمواجهة هذا التكتل الدفاعي...",
    askCoachBtn: "تلقي التوجيهات",
    resetPitch: "إعادة ضبط",
    stepForward: "الخطوة التالية",
    stepBack: "الخطوة السابقة",

    drillsTitle: "التمارين التكتيكية المقترحة",
    actionBoard: "لوحة المهام التكتيكية",
    tacticalPrinciples: "المبادئ التكتيكية",
  },

  Japanese: {
    navSquad: "スカッド",
    navStruggles: "課題ログ",
    navImprove: "改善",
    navTraining: "トレーニング",
    navSimulate: "シミュレーター",
    navLeave: "退出",

    heroBadge: "グラフ連携タクティカル・インテリジェンス",
    heroTitle1: "連携型フットボール戦術と",
    heroTitleHighlight: "マッチ・シミュレーター",
    heroSubtitle: "選手がピッチの課題を報告。Relate Cypherグラフが構造的弱点を視覚的なパスコースと練習メニューに変換します。",
    countryDropdownLabel: "国・地域を選択",
    languageDropdownLabel: "言語を選択",
    launchDemoBtn: "デモチーム起動 (MeshMat Squad)",
    seeDemoProblemBtn: "デモチームの課題を確認",
    createTeamBtn: "チーム作成",
    joinWithCodeBtn: "コードで参加",

    squadTitle: "戦術ピッチ＆スターティングXI",
    squadSubtitle: "選手を配置し、キャプテンマークを付与して戦術ケミストリーを分析。",
    formation: "フォーメーション",
    captain: "キャプテン",
    viceCaptain: "副キャプテン",
    startingXI: "スタメン (11人)",
    bench: "ベンチ・控え",
    saveFormation: "フォーメーション保存",
    addPlayer: "選手を追加",
    significantFactor: "プレイスタイル特徴",

    simulateTitle: "試合＆セットプレー・シミュレーター",
    tacticalAdvisor: "戦術アドバイザー＆マスタークラス",
    selectManager: "監督を選択",
    playstyle: "プレイスタイル",
    opponentShape: "相手ブロック",
    runSimulation: "シミュレーション実行",
    passProbability: "パス成功率",
    dailyQueriesRemaining: "本日の監督質問 残り回数",
    askCoachPrompt: "相手ブロックを攻略するための戦術指示を質問...",
    askCoachBtn: "戦術指示を取得",
    resetPitch: "リセット",
    stepForward: "次のステップ",
    stepBack: "前のステップ",

    drillsTitle: "処方されたトレーニングドリル",
    actionBoard: "アクションボード",
    tacticalPrinciples: "戦術原則",
  },

  Korean: {
    navSquad: "스쿼드",
    navStruggles: "전술 과제",
    navImprove: "성장",
    navTraining: "훈련",
    navSimulate: "시뮬레이터",
    navLeave: "나가기",

    heroBadge: "그래프 기반 축구 전술 인텔리전스",
    heroTitle1: "연결형 축구 전술 분석 및",
    heroTitleHighlight: "매치 시뮬레이터",
    heroSubtitle: "선수들의 경기 중 어려움을 입력하면, Relate 그래프가 팀 문제를 분석하여 시각적 패스 루트와 맞춤 훈련으로 변환합니다.",
    countryDropdownLabel: "국가 / 대륙 선택",
    languageDropdownLabel: "선호 언어 선택",
    launchDemoBtn: "데모 팀 실행 (MeshMat Squad)",
    seeDemoProblemBtn: "데모 팀 전술 문제 확인",
    createTeamBtn: "팀 생성",
    joinWithCodeBtn: "코드로 참가",

    squadTitle: "전술 피치 & 선발 XI",
    squadSubtitle: "선수를 배치하고 주장 완장을 설정하여 전술 시너지를 극대화하세요.",
    formation: "포메이션",
    captain: "주장",
    viceCaptain: "부주장",
    startingXI: "선발 라인업",
    bench: "교체 명단",
    saveFormation: "포메이션 저장",
    addPlayer: "선수 추가",
    significantFactor: "주요 특징",

    simulateTitle: "매치 및 세트피스 시뮬레이터",
    tacticalAdvisor: "전술 자문 & 마스터클래스",
    selectManager: "전술 감독 선택",
    playstyle: "플레이스타일",
    opponentShape: "상대 수비 블록",
    runSimulation: "시뮬레이션 실행",
    passProbability: "패스 성공률",
    dailyQueriesRemaining: "금일 남은 감독 질문 횟수",
    askCoachPrompt: "상대 수비 블록을 공략할 전술 지침을 감독에게 요청하세요...",
    askCoachBtn: "전술 지시 받기",
    resetPitch: "초기화",
    stepForward: "다음 단계",
    stepBack: "이전 단계",

    drillsTitle: "처방된 훈련 드릴",
    actionBoard: "전술 실행 보드",
    tacticalPrinciples: "전술 원칙",
  },

  Bengali: {
    navSquad: "দল (স্কোয়াড)",
    navStruggles: "সমস্যাসমূহ",
    navImprove: "উন্নতি",
    navTraining: "প্রশিক্ষণ",
    navSimulate: "সিমুলেটর",
    navLeave: "প্রস্থান",

    heroBadge: "গ্রাফ-চালিত ফুটবল বুদ্ধিমত্তা",
    heroTitle1: "সংযুক্ত ফুটবল কৌশল এবং",
    heroTitleHighlight: "ম্যাচ সিমুলেটর",
    heroSubtitle: "খেলোয়াড়দের সমস্যাগুলোকে রিলেট গ্রাফ দৃশ্যমান পাসিং লেন এবং সুনির্দিষ্ট অনুশীলনে রূপান্তরিত করে।",
    countryDropdownLabel: "দেশ বা মহাদেশ নির্বাচন করুন",
    languageDropdownLabel: "পছন্দের ভাষা",
    launchDemoBtn: "ডেমো টিম চালু করুন (MeshMat Squad)",
    seeDemoProblemBtn: "ডেমো দলের সমস্যা দেখুন",
    createTeamBtn: "নতুন দল তৈরি করুন",
    joinWithCodeBtn: "কোড দিয়ে যোগ দিন",

    squadTitle: "কৌশলগত মাঠ ও শুরুর একাদশ",
    squadSubtitle: "খেলোয়াড় সাজান, অধিনায়কের আর্মব্যান্ড দিন এবং দলীয় রসায়ন পর্যালোচনা করুন।",
    formation: "ফরমেশন",
    captain: "অধিনায়ক (C)",
    viceCaptain: "সহ-অধিনায়ক (VC)",
    startingXI: "শুরুর একাদশ",
    bench: "বিকল্প বেঞ্চ",
    saveFormation: "ফরমেশন সংরক্ষণ করুন",
    addPlayer: "খেলোয়াড় যোগ করুন",
    significantFactor: "মূল দক্ষতা",

    simulateTitle: "ম্যাচ ও সেট-পিস সিমুলেটর",
    tacticalAdvisor: "কৌশলগত কোচ ও মাস্টারক্লাস",
    selectManager: "ম্যানেজার নির্বাচন করুন",
    playstyle: "খেলার ধরন",
    opponentShape: "প্রতিপক্ষের ব্লক",
    runSimulation: "সিমুলেশন চালান",
    passProbability: "পাস সম্পূর্ণতার হার",
    dailyQueriesRemaining: "দৈনিক কোচের প্রশ্ন অবশিষ্ট",
    askCoachPrompt: "এই ব্লকের বিরুদ্ধে কোচের নির্দেশনা জানতে প্রশ্ন করুন...",
    askCoachBtn: "কৌশলগত নির্দেশ পান",
    resetPitch: "রিসেট",
    stepForward: "পরবর্তী ধাপ",
    stepBack: "পূর্ববর্তী ধাপ",

    drillsTitle: "প্রস্তাবিত ড্রিলসমূহ",
    actionBoard: "অ্যাকশন বোর্ড",
    tacticalPrinciples: "কৌশলগত মূলনীতি",
  },

  Tamil: {
    navSquad: "அணி (Squad)",
    navStruggles: "சிக்கல்கள்",
    navImprove: "மேம்பாடு",
    navTraining: "பயிற்சி",
    navSimulate: "சிமுலேட்டர்",
    navLeave: "வெளியேறு",

    heroBadge: "கிராஃப் அடிப்படையிலான கால்பந்து உத்திகள்",
    heroTitle1: "ஒருங்கிணைந்த உத்தி நுண்ணறிவு மற்றும்",
    heroTitleHighlight: "போட்டி சிமுலேட்டர்",
    heroSubtitle: "வீரர்களின் களப் பிரச்சனைகளை ஆராய்ந்து துல்லியமான பாஸிங் வழிகள் மற்றும் பயிற்சிகளாக மாற்றுகிறது.",
    countryDropdownLabel: "நாடு / கண்டத்தைத் தேர்ந்தெடுக்கவும்",
    languageDropdownLabel: "விருப்ப மொழி",
    launchDemoBtn: "டெமோ அணியைத் தொடங்கு (MeshMat Squad)",
    seeDemoProblemBtn: "டெமோ அணியின் சிக்கலைப் பார்",
    createTeamBtn: "அணி உருவாக்கு",
    joinWithCodeBtn: "குறியீட்டுடன் இணை",

    squadTitle: "உத்திக் களம் மற்றும் தொடக்க 11 வீரர்கள்",
    squadSubtitle: "வீரர்களை களத்தில் அமைத்து தலைமைப் பொறுப்புகளை வழங்கவும்.",
    formation: "அணி வடிவமைப்பு (Formation)",
    captain: "கேப்டன்",
    viceCaptain: "துணை கேப்டன்",
    startingXI: "தொடக்க 11",
    bench: "மாற்று வீரர்கள் (Bench)",
    saveFormation: "வடிவமைப்பைச் சேமி",
    addPlayer: "வீரரைச் சேர்",
    significantFactor: "முக்கிய பண்பு",

    simulateTitle: "போட்டி மற்றும் செட்-பீஸ் சிமுலேட்டர்",
    tacticalAdvisor: "உத்திப் பயிற்றுநர் & மாஸ்டர்கிளாஸ்",
    selectManager: "மேலாளரைத் தேர்ந்தெடு",
    playstyle: "ஆட்ட உத்தி முறை",
    opponentShape: "எதிரணி தடுப்பு அரண்",
    runSimulation: "சிமுலேஷன் இயக்கு",
    passProbability: "பாஸ் வெற்றி விகிதம்",
    dailyQueriesRemaining: "இன்றைய பயிற்சியாளர் வினாக்கள் மீதம்",
    askCoachPrompt: "எதிரணிக்கு எதிரான உத்தி வழிகாட்டலைக் கேட்கவும்...",
    askCoachBtn: "உத்தி வழிகாட்டல் பெறுக",
    resetPitch: "மீட்டமை",
    stepForward: "அடுத்த படி",
    stepBack: "முந்தைய படி",

    drillsTitle: "பரிந்துரைக்கப்பட்ட பயிற்சிகள்",
    actionBoard: "செயல் பலகை",
    tacticalPrinciples: "உத்திக் கோட்பாடுகள்",
  },

  Telugu: {
    navSquad: "జట్టు (Squad)",
    navStruggles: "సమస్యలు",
    navImprove: "మెరుగుదల",
    navTraining: "శిక్షణ",
    navSimulate: "సిమ్యులేటర్",
    navLeave: "నిష్క్రమించు",

    heroBadge: "గ్రాఫ్ ఆధారిత వ్యూహాత్మక ఫుట్‌బాల్ విశ్లేషణ",
    heroTitle1: "సమగ్ర ఫుట్‌బాల్ వ్యూహం మరియు",
    heroTitleHighlight: "మ్యాచ్ సిమ్యులేటర్",
    heroSubtitle: "ఆటగాళ్ల సమస్యలను గ్రహించి, సరైన పాసింగ్ మార్గాలు మరియు శిక్షణ కసరత్తులుగా మారుస్తుంది.",
    countryDropdownLabel: "దేశం / ఖండం ఎంచుకోండి",
    languageDropdownLabel: "ప్రాధాన్య భాష",
    launchDemoBtn: "డెమో జట్టును ప్రారంభించండి (MeshMat Squad)",
    seeDemoProblemBtn: "డెమో జట్టు సమస్యను చూడండి",
    createTeamBtn: "జట్టును సృష్టించండి",
    joinWithCodeBtn: "కోడ్‌తో చేరండి",

    squadTitle: "వ్యూహాత్మక మైదానం & ప్రారంభ 11",
    squadSubtitle: "ఆటగాళ్లను అమర్చండి, నాయకత్వ బాధ్యతలు ఇవ్వండి మరియు జట్టు అనుసంధానాన్ని చూడండి.",
    formation: "ఫార్మేషన్",
    captain: "కెప్టెన్",
    viceCaptain: "వైస్-కెప్టెన్",
    startingXI: "ప్రారంభ 11",
    bench: "ప్రత్యామ్నాయ బెంచ్",
    saveFormation: "ఫార్మేషన్ భద్రపరచండి",
    addPlayer: "ఆటగాడిని జోడించండి",
    significantFactor: "ప్రధాన నైపుణ్యం",

    simulateTitle: "మ్యాచ్ మరియు సెట్-పీస్ సిమ్యులేటర్",
    tacticalAdvisor: "వ్యూహాత్మక కోచ్ & మాస్టర్‌క్లాస్",
    selectManager: "మేనేజర్‌ని ఎంచుకోండి",
    playstyle: "ఆట శైలి",
    opponentShape: "ప్రత్యర్థి డిఫెన్స్",
    runSimulation: "సిమ్యులేషన్ అమలు చేయండి",
    passProbability: "పాస్ సంభావ్యత",
    dailyQueriesRemaining: "నేటి మిగిలిన కోచ్ ప్రశ్నలు",
    askCoachPrompt: "ప్రత్యర్థి బ్లాక్‌ను ఎదుర్కొనేందుకు వ్యూహాత్మక సలహా అడగండి...",
    askCoachBtn: "వ్యూహాత్మక సూచనలను పొందండి",
    resetPitch: "రీసెట్ చేయండి",
    stepForward: "తదుపరి అడుగు",
    stepBack: "మునుపటి అడుగు",

    drillsTitle: "నిర్దేశించిన ఫుట్‌బాల్ డ్రిల్స్",
    actionBoard: "యాక్షన్ బోర్డు",
    tacticalPrinciples: "వ్యూహాత్మక సూత్రాలు",
  },

  Marathi: {
    navSquad: "संघ (Squad)",
    navStruggles: "अडचणी",
    navImprove: "सुधारणा",
    navTraining: "प्रशिक्षण",
    navSimulate: "सिम्युलेटर",
    navLeave: "बाहेर पडा",

    heroBadge: "ग्राफ-संचलित फुटबॉल बुद्धिमत्ता",
    heroTitle1: "संलग्न फुटबॉल रणनिती आणि",
    heroTitleHighlight: "मॅच सिम्युलेटर",
    heroSubtitle: "खेळाडूंच्या अडचणींचे विश्लेषण करून मैदानावरील अचूक उपाय आणि सरावामध्ये रूपांतर करतो.",
    countryDropdownLabel: "देश / खंड निवडा",
    languageDropdownLabel: "पसंतीची भाषा",
    launchDemoBtn: "डेमो टीम सुरू करा (MeshMat Squad)",
    seeDemoProblemBtn: "डेमो टीमची समस्या पहा",
    createTeamBtn: "नवीन संघ तयार करा",
    joinWithCodeBtn: "कोडने सामील व्हा",

    squadTitle: "रणनीतिक मैदान व सुरुवातीचे ११ खेळाडू",
    squadSubtitle: "खेळाडू मैदानात ठेवा, कर्णधारपद द्या आणि ताळमेळ तपासा.",
    formation: "फॉर्मेशन",
    captain: "कर्णधार (C)",
    viceCaptain: "उपकर्णधार (VC)",
    startingXI: "सुरुवातीचे ११",
    bench: "राखीव खेळाडू (Bench)",
    saveFormation: "फॉर्मेशन जतन करा",
    addPlayer: "खेळाडू जोडा",
    significantFactor: "मुख्य वैशिष्ट्य",

    simulateTitle: "मॅच आणि सेट-पीस सिम्युलेटर",
    tacticalAdvisor: "रणनीतिक सल्लागार व मास्टरक्लास",
    selectManager: "व्यवस्थापक (मॅनेजर) निवडा",
    playstyle: "खेळण्याची शैली",
    opponentShape: "विरोधी बचावात्मक ब्लॉक",
    runSimulation: "सिम्युलेशन सुरू करा",
    passProbability: "पास पूर्णता शक्यता",
    dailyQueriesRemaining: "आज शिल्लक राहिलेले कोच प्रश्न",
    askCoachPrompt: "या बचावाविरुद्ध रणनीतिक सल्ल्यासाठी कोचला विचारा...",
    askCoachBtn: "रणनीतिक निर्देश मिळवा",
    resetPitch: "रीसेट करा",
    stepForward: "पुढील पाऊल",
    stepBack: "मागील पाऊल",

    drillsTitle: "शिफारस केलेले सराव (Drills)",
    actionBoard: "अ‍ॅक्शन बोर्ड",
    tacticalPrinciples: "सामरिक तत्त्वे",
  },

  Kannada: {
    navSquad: "ತಂಡ (Squad)",
    navStruggles: "ಸವಾಲುಗಳು",
    navImprove: "ಸುಧಾರಣೆ",
    navTraining: "ತರಬೇತಿ",
    navSimulate: "ಸಿಮ್ಯುಲೇಟರ್",
    navLeave: "ನಿರ್ಗಮಿಸಿ",

    heroBadge: "ಗ್ರಾಫ್ ಆಧಾರಿತ ತಂತ್ರಗಾರಿಕೆ",
    heroTitle1: "ಸಂಯೋಜಿತ ಫುಟ್‌ಬಾಲ್ ಬುದ್ಧಿವಂತಿಕೆ ಮತ್ತು",
    heroTitleHighlight: "ಪಂದ್ಯ ಸಿಮ್ಯುಲೇಟರ್",
    heroSubtitle: "ಆಟಗಾರರ ಸವಾಲುಗಳನ್ನು ಅರ್ಥೈಸಿಕೊಂಡು ನಿಖರವಾದ ಪಾಸಿಂಗ್ ಹಾಗೂ ತರಬೇತಿ ಅಭ್ಯಾಸಗಳನ್ನು ನೀಡುತ್ತದೆ.",
    countryDropdownLabel: "ದೇಶ / ಖಂಡ ಆಯ್ಕೆಮಾಡಿ",
    languageDropdownLabel: "ಆದ್ಯತೆಯ ಭಾಷೆ",
    launchDemoBtn: "ಡೆಮೊ ತಂಡ ಪ್ರಾರಂಭಿಸಿ (MeshMat Squad)",
    seeDemoProblemBtn: "ಡೆಮೊ ತಂಡದ ಸವಾಲುಗಳನ್ನು ವೀಕ್ಷಿಸಿ",
    createTeamBtn: "ತಂಡ ರಚಿಸಿ",
    joinWithCodeBtn: "ಕೋಡ್ ಮೂಲಕ ಸೇರಿ",

    squadTitle: "ವ್ಯೂಹಾತ್ಮಕ ಮೈದಾನ & ಆರಂಭಿಕ ೧೧",
    squadSubtitle: "ಆಟಗಾರರನ್ನು ಮೈದಾನದಲ್ಲಿ ಜೋಡಿಸಿ, ನಾಯಕತ್ವ ಹಂಚಿ ಹಾಗೂ ತಂತ್ರಗಾರಿಕೆಯ ಹೊಂದಾಣಿಕೆಯನ್ನು ವೀಕ್ಷಿಸಿ.",
    formation: "ರಚನೆ (Formation)",
    captain: "ನಾಯಕ (C)",
    viceCaptain: "ಉಪನಾಯಕ (VC)",
    startingXI: "ಆರಂಭಿಕ ೧೧",
    bench: "ಮೀಸಲು ಆಟಗಾರರು",
    saveFormation: "ರಚನೆ ಉಳಿಸಿ",
    addPlayer: "ಆಟಗಾರನನ್ನು ಸೇರಿಸಿ",
    significantFactor: "ಪ್ರಮುಖ ಅಂಶ",

    simulateTitle: "ಪಂದ್ಯ & ಸೆಟ್-ಪೀಸ್ ಸಿಮ್ಯುಲೇಟರ್",
    tacticalAdvisor: "ತಂತ್ರಗಾರಿಕೆ ಕೋಚ್ & ಮಾಸ್ಟರ್‌ಕ್ಲಾಸ್",
    selectManager: "ಮ್ಯಾನೇಜರ್ ಆಯ್ಕೆಮಾಡಿ",
    playstyle: "ಆಟದ ಶೈಲಿ",
    opponentShape: "ಎದುರಾಳಿ ರಕ್ಷಣಾ ಕೋಟೆ",
    runSimulation: "ಸಿಮ್ಯುಲೇಶನ್ ರನ್ ಮಾಡಿ",
    passProbability: "ಪಾಸ್ ಯಶಸ್ಸಿನ ಸಾಧ್ಯತೆ",
    dailyQueriesRemaining: "ದೈನಂದಿನ ಕೋಚ್ ಪ್ರಶ್ನೆಗಳು ಉಳಿದಿವೆ",
    askCoachPrompt: "ಎದುರಾಳಿ ರಕ್ಷಣೆಯ ವಿರುದ್ಧ ಕಾರ್ಯತಂತ್ರವನ್ನು ಕೇಳಿ...",
    askCoachBtn: "ತಂತ್ರಗಾರಿಕೆ ನಿರ್ದೇಶನಗಳನ್ನು ಪಡೆಯಿರಿ",
    resetPitch: "ಮರುಹೊಂದಿಸಿ",
    stepForward: "ಮುಂದಿನ ಹಂತ",
    stepBack: "ಹಿಂದಿನ ಹಂತ",

    drillsTitle: "ಸೂಚಿಸಲಾದ ತರಬೇತಿ ಅಭ್ಯಾಸಗಳು",
    actionBoard: "ಆಕ್ಷನ್ ಬೋರ್ಡ್",
    tacticalPrinciples: "ವ್ಯೂಹಾತ್ಮಕ ತತ್ವಗಳು",
  },
};

/**
 * Returns the localized dictionary for the selected language,
 * falling back cleanly to English if a language isn't explicitly defined.
 */
import { getLocaleDictionary, TranslationKey } from "./locales";

export type MergedDictionary = TranslationDictionary &
  Record<TranslationKey, string> &
  Record<string, string> &
  ((key: TranslationKey | string) => string);

export function getTranslations(languageName?: string | null): MergedDictionary {
  const localeDict = getLocaleDictionary(languageName);
  let legacyMatch: Partial<TranslationDictionary> = {};

  if (languageName) {
    const directMatch = TRANSLATIONS[languageName];
    if (directMatch) {
      legacyMatch = directMatch;
    } else {
      const normalized = languageName.toLowerCase().trim();
      if (normalized.includes("german") || normalized.includes("deutsch")) {
        legacyMatch = TRANSLATIONS.German;
      } else if (normalized.includes("spanish") || normalized.includes("español") || normalized.includes("espanol")) {
        legacyMatch = TRANSLATIONS.Spanish;
      } else if (normalized.includes("french") || normalized.includes("français") || normalized.includes("francais")) {
        legacyMatch = TRANSLATIONS.French;
      } else if (normalized.includes("hindi") || normalized.includes("हिन्दी")) {
        legacyMatch = TRANSLATIONS.Hindi;
      } else {
        for (const [key, dict] of Object.entries(TRANSLATIONS)) {
          if (normalized.includes(key.toLowerCase()) || key.toLowerCase().includes(normalized)) {
            legacyMatch = dict;
            break;
          }
        }
      }
    }
  }

  const mergedObj: Record<string, any> = {
    ...TRANSLATIONS.English,
    ...legacyMatch,
    ...localeDict,
  };

  const translateFn = (key: string): string => {
    return mergedObj[key] || (localeDict as any)[key] || key;
  };

  return Object.assign(translateFn, mergedObj) as unknown as MergedDictionary;
}
