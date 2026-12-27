export const pages = [
  {
    id: 'home', label: 'Home', title: 'Your money, understood',
    emptyTitle: 'Nothing to show yet',
    emptyText: 'Your monthly and yearly summary will appear here once transaction upload is ready.',
    icon: 'M3 11l9-8 9 8M5 10v10h14V10',
  },
  {
    id: 'upload', label: 'Upload', title: 'Upload transactions',
    emptyTitle: 'Upload is coming soon',
    emptyText: 'You will be able to add Excel or CSV statements. They will stay on your device.',
    icon: 'M12 16V4m-5 5l5-5 5 5M4 20h16',
  },
  {
    id: 'transactions', label: 'Transactions', title: 'Transactions',
    emptyTitle: 'No transactions yet',
    emptyText: 'Your transactions and their categories will be listed here.',
    icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  },
  {
    id: 'insights', label: 'Insights', title: 'Insights',
    emptyTitle: 'No insights yet',
    emptyText: 'Money leaks and advice will appear here, each with its supporting figures.',
    icon: 'M12 3a6 6 0 00-3 11v3h6v-3a6 6 0 00-3-11zM10 21h4',
  },
  {
    id: 'more', label: 'More', title: 'More',
    emptyTitle: 'Settings are coming soon',
    emptyText: 'Profiles, currency, passcode and data deletion will live here.',
    icon: 'M5 12h.01M12 12h.01M19 12h.01',
  },
] as const
