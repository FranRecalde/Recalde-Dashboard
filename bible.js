/* Bible data: books with chapter counts, and a list of verses for "verse of the day". */
window.RD_BIBLE = {
  books: [
    ['Genesis', 50], ['Exodus', 40], ['Leviticus', 27], ['Numbers', 36], ['Deuteronomy', 34], ['Joshua', 24], ['Judges', 21], ['Ruth', 4],
    ['1 Samuel', 31], ['2 Samuel', 24], ['1 Kings', 22], ['2 Kings', 25], ['1 Chronicles', 29], ['2 Chronicles', 36], ['Ezra', 10], ['Nehemiah', 13],
    ['Esther', 10], ['Job', 42], ['Psalms', 150], ['Proverbs', 31], ['Ecclesiastes', 12], ['Song of Solomon', 8], ['Isaiah', 66], ['Jeremiah', 52],
    ['Lamentations', 5], ['Ezekiel', 48], ['Daniel', 12], ['Hosea', 14], ['Joel', 3], ['Amos', 9], ['Obadiah', 1], ['Jonah', 4], ['Micah', 7],
    ['Nahum', 3], ['Habakkuk', 3], ['Zephaniah', 3], ['Haggai', 2], ['Zechariah', 14], ['Malachi', 4],
    ['Matthew', 28], ['Mark', 16], ['Luke', 24], ['John', 21], ['Acts', 28], ['Romans', 16], ['1 Corinthians', 16], ['2 Corinthians', 13],
    ['Galatians', 6], ['Ephesians', 6], ['Philippians', 4], ['Colossians', 4], ['1 Thessalonians', 5], ['2 Thessalonians', 3], ['1 Timothy', 6],
    ['2 Timothy', 4], ['Titus', 3], ['Philemon', 1], ['Hebrews', 13], ['James', 5], ['1 Peter', 5], ['2 Peter', 3], ['1 John', 5], ['2 John', 1],
    ['3 John', 1], ['Jude', 1], ['Revelation', 22]
  ],
  // One per day, cycling through the year. Edit freely.
  daily: [
    'John 3:16', 'Psalms 23:1-3', 'Proverbs 3:5-6', 'Isaiah 40:31', 'Philippians 4:6-7', 'Romans 8:28', 'Joshua 1:9', 'Jeremiah 29:11',
    'Matthew 11:28-30', 'Psalms 46:1', 'Lamentations 3:22-23', 'Romans 12:2', '2 Corinthians 5:17', 'Galatians 5:22-23', 'Ephesians 2:8-9',
    'Hebrews 11:1', 'James 1:5', '1 Peter 5:7', '1 John 4:19', 'Micah 6:8', 'Psalms 119:105', 'Matthew 5:14-16', 'Matthew 6:33',
    'John 14:6', 'John 15:5', 'Colossians 3:23', '1 Corinthians 13:4-7', 'Psalms 37:4', 'Isaiah 41:10', 'Zephaniah 3:17', 'Philippians 4:13',
    'Psalms 121:1-2', 'Proverbs 16:3', 'Romans 15:13', 'Deuteronomy 31:8', 'Psalms 34:8', 'Nehemiah 8:10', 'Ecclesiastes 3:1',
    'Matthew 22:37-39', 'John 1:5', 'John 8:12', 'John 11:25-26', 'Romans 5:8', 'Romans 10:9', '2 Timothy 1:7', 'Hebrews 12:1-2',
    'Hebrews 13:8', 'James 1:17', '1 Thessalonians 5:16-18', 'Psalms 16:11', 'Psalms 27:1', 'Psalms 91:1-2', 'Psalms 103:1-2',
    'Psalms 118:24', 'Psalms 139:14', 'Proverbs 17:22', 'Proverbs 22:6', 'Isaiah 9:6', 'Isaiah 26:3', 'Isaiah 43:2', 'Isaiah 53:5',
    'Matthew 28:19-20', 'Mark 10:27', 'Luke 1:37', 'Luke 2:10-11', 'Acts 1:8', 'Ephesians 3:20', 'Ephesians 4:32', 'Ephesians 6:10',
    'Colossians 3:15', '1 Corinthians 10:13', '1 Corinthians 16:14', '2 Corinthians 12:9', 'Galatians 6:9', 'Philippians 1:6',
    'Joshua 24:15', 'Ruth 1:16', '1 Samuel 16:7', 'Psalms 19:1', 'Psalms 46:10', 'Psalms 133:1', 'Revelation 21:4', '1 John 1:9',
    '2 Chronicles 7:14', 'Exodus 14:14', 'Numbers 6:24-26', 'Genesis 1:1', 'Matthew 5:9', 'Matthew 7:7', 'John 16:33', 'Romans 8:38-39'
  ],
  // Special days (month-day) override the cycle.
  special: { '12-24': 'Luke 2:10-11', '12-25': 'Isaiah 9:6', '12-31': 'Lamentations 3:22-23', '01-01': '2 Corinthians 5:17' },
  translations: [['web', 'World English Bible'], ['kjv', 'King James Version'], ['bbe', 'Basic English']]
};
