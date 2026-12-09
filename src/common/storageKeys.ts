export const storageKeys = {
  events: 'events',
  categories: 'categories',
  settings: {
    calendarView: 'calendarView',
    eventCalendarView: 'eventCalendarView',
    projectColorMaps: 'projectColorMaps',
    insightsVisible: 'insightsVisible',
    homeChartCollapsed: 'homeChartCollapsed',
    dateDisplayFormat: 'dateDisplayFormat',
    firstDayOfWeek: 'firstDayOfWeek',
    weekendDays: 'weekendDays',
    dailyTargetEnabled: 'dailyTargetEnabled',
    dailyTargetHours: 'dailyTargetHours',
    useDefaultTasks: 'useDefaultTasks',
    useCategories: 'useCategories',
    rememberLastSelectedDate: 'rememberLastSelectedDate',
    autoSelectToday: 'autoSelectToday',
    // Renamed from 'showGarden' when the default became off: the old key holds an auto-written `true` for everyone
    showGarden: 'gardenEnabled',
    lastSelectedDate: 'lastSelectedDate',
    backgroundUrl: 'backgroundUrl',
    backgroundImageMode: 'backgroundImageMode',
    backgroundBlur: 'backgroundBlur',
    theme: 'app-theme',
  },
  jira: {
    config: 'jiraConfig',
    lastSyncDate: 'jiraLastSyncDate',
  },
  chat: {
    history: 'chatHistory',
  },
  catchUp: {
    summaries: 'catchupSummaries',
  },
  garden: 'garden',
  notifications: {
    greetingFirstSeenAt: 'notificationGreetingFirstSeenAt',
    greetingLastShownAt: 'notificationGreetingLastShownAt',
  },
};
