import type { ThemeId } from '../data/themes';

export type LanguageCode = 'en' | 'hi' | 'mr';

export interface TranslationDict {
  langName: string;
  settings: string;
  resetDay: string;
  login: string;
  logout: string;
  addTimetable: string;
  disruptionsLogged: string;
  disruptionLogged: string;
  scheduleTitle: string;
  sessionsSummary: (total: number, updated: number, cancelled: number) => string;
  verifiedNoClashes: string;
  issuesFound: (count: number) => string;
  validatorConflicts: string;
  viewSchedule: string;
  viewTable: string;
  noClassesInSlot: (slotLabel: string) => string;
  labBadge: string;
  cancelledBadge: string;
  updatedBadge: string;
  scheduledBadge: string;
  wasLabel: string;
  tableHeaders: {
    time: string;
    class: string;
    subject: string;
    faculty: string;
    room: string;
    status: string;
  };
  legend: {
    lecture: string;
    lab: string;
    changed: string;
    cancelled: string;
    hint: string;
  };
  historyTitle: string;
  historyCount: (n: number) => string;
  historyEmpty: string;
  unavailableLabel: string;
  noChanges: string;
  sessionsTouched: (n: number) => string;
  cancelledWord: string;
  reportTitle: string;
  reportSubtitle: string;
  inputPlaceholder: string;
  send: string;
  tryExample: string;
  myClassesOnly: string;
  allClasses: string;
  signedInAs: string;
  quickLeaveBtn: string;
  readyTitle: string;
  readyBody: string;
  clarifyTitle: string;
  understoodSoFar: string;
  clarifyNote: string;
  section1: string;
  section2: string;
  section3: string;
  section4: string;
  parserRules: string;
  parserLlm: string;
  noAffected: string;
  earlierFixBroken: string;
  noChangesNeeded: string;
  copy: string;
  copied: string;
  noTimetableTitle: string;
  noTimetableBody: (dateLabel: string) => string;
  addForDateBtn: (dateLabel: string) => string;
  returnToDefaultBtn: string;
  deleteDateBtn: string;
  navTimetable: string;
  viewUpdatedTimetable: string;
  themes: Record<ThemeId, string>;
  themeSectionTitle: string;
  languageSectionTitle: string;
  loginModal: {
    title: string;
    subtitle: string;
    accountLabel: string;
    coordinatorOption: string;
    pinLabel: string;
    pinPlaceholder: string;
    signInBtn: string;
    cancelBtn: string;
    demoNote: string;
    invalidPin: string;
  };
  addModal: {
    title: string;
    subtitle: string;
    dateLabel: string;
    copyDefaultBtn: string;
    sessionsHeading: string;
    addRowBtn: string;
    classPlaceholder: string;
    subjectPlaceholder: string;
    isLabLabel: string;
    saveBtn: string;
    cancelBtn: string;
    validationError: string;
    emptyRowsError: string;
    missingFieldsError: string;
  };
  noticeHeader: string;
  noticeFooter: string;
  noticeNoChange: string;
  noticeCancelled: string;
  noticeMovedTo: (newTime: string, oldTime: string) => string;
  noticeFaculty: string;
  noticeRoom: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: {
    langName: 'English',
    settings: 'Settings',
    resetDay: 'Reset day',
    login: 'Faculty Login',
    logout: 'Log out',
    addTimetable: 'Add Date',
    disruptionsLogged: 'disruptions logged',
    disruptionLogged: 'disruption logged',
    scheduleTitle: 'Timetable',
    sessionsSummary: (total, updated, cancelled) =>
      `${total} sessions · ${updated} updated · ${cancelled} cancelled`,
    verifiedNoClashes: 'Verified: no clashes',
    issuesFound: (n) => `${n} issue${n === 1 ? '' : 's'} found`,
    validatorConflicts: 'Validator detected conflicts:',
    viewSchedule: 'Schedule',
    viewTable: 'Table',
    noClassesInSlot: (slotLabel) => `No classes scheduled in ${slotLabel}`,
    labBadge: 'Lab',
    cancelledBadge: 'Cancelled',
    updatedBadge: 'Updated',
    scheduledBadge: 'Scheduled',
    wasLabel: 'was',
    tableHeaders: {
      time: 'Time',
      class: 'Class',
      subject: 'Subject',
      faculty: 'Faculty',
      room: 'Room',
      status: 'Status',
    },
    legend: {
      lecture: 'Lecture',
      lab: 'Lab session',
      changed: 'Changed cell (shows "was ...")',
      cancelled: 'Cancelled / no solution',
      hint: 'Type a disruption message to update',
    },
    historyTitle: 'Disruptions So Far',
    historyCount: (n) => `${n} message${n === 1 ? '' : 's'}`,
    historyEmpty:
      'No disruptions reported yet. Each new message builds on the updated timetable and re-validates every earlier fix.',
    unavailableLabel: 'unavailable',
    noChanges: '0 changes',
    sessionsTouched: (n) => `${n} session${n === 1 ? '' : 's'} touched`,
    cancelledWord: 'cancelled',
    reportTitle: 'Report a Disruption',
    reportSubtitle:
      'Describe who or what is unavailable in everyday language.',
    inputPlaceholder: 'e.g. Patil sir is on leave after 11',
    send: 'Send',
    tryExample: 'Try an example:',
    myClassesOnly: 'My classes',
    allClasses: 'All classes',
    signedInAs: 'Signed in:',
    quickLeaveBtn: 'Report my leave after 11',
    readyTitle: 'Ready to rescue the schedule',
    readyBody:
      'Enter a faculty absence or room issue above. The solver finds the smallest clash-free fix, updates the timetable, and drafts a student notice.',
    clarifyTitle: 'Clarification Needed',
    understoodSoFar: 'Understood so far:',
    clarifyNote:
      'The timetable was not changed because missing details are never guessed. Try one of these clear phrasings:',
    section1: '1. Understood',
    section2: '2. Affected Classes',
    section3: '3. Suggested Fix',
    section4: '4. Student Notice',
    parserRules: 'Rule-based parser',
    parserLlm: 'LLM JSON + verified',
    noAffected: 'No scheduled classes are affected.',
    earlierFixBroken: 'Earlier fix broken',
    noChangesNeeded: 'No changes needed — existing schedule remains valid.',
    copy: 'Copy',
    copied: 'Copied',
    noTimetableTitle: 'No timetable added for this date yet',
    noTimetableBody: (dateLabel) =>
      `Create a schedule for ${dateLabel} or switch back to the default demo day.`,
    addForDateBtn: (dateLabel) => `Add timetable for ${dateLabel}`,
    returnToDefaultBtn: 'Return to Tue 22',
    deleteDateBtn: 'Remove date',
    navTimetable: 'Timetable',
    viewUpdatedTimetable: 'View updated timetable',
    themes: {
      crimson: 'Crimson',
      ocean: 'Ocean Blue',
      emerald: 'Emerald',
      indigo: 'Indigo',
      charcoal: 'Charcoal',
    },
    themeSectionTitle: 'Color Theme',
    languageSectionTitle: 'Language',
    loginModal: {
      title: 'Faculty Portal Login',
      subtitle: 'Highlight your classes and report absences quickly',
      accountLabel: 'Select faculty member or coordinator',
      coordinatorOption: 'Timetable Coordinator (Admin)',
      pinLabel: 'Demo Passcode (4 digits)',
      pinPlaceholder: 'Enter 1234',
      signInBtn: 'Sign in',
      cancelBtn: 'Cancel',
      demoNote:
        'Client-side demo sign-in stored in your browser (no server required). Use passcode 1234 for any faculty account.',
      invalidPin: 'Please enter the demo passcode 1234 to sign in.',
    },
    addModal: {
      title: 'Add Timetable for Upcoming Date',
      subtitle: 'Saved locally in your browser so static deployment keeps working',
      dateLabel: 'Select date',
      copyDefaultBtn: 'Copy Tuesday 22 template',
      sessionsHeading: 'Scheduled Sessions',
      addRowBtn: 'Add session row',
      classPlaceholder: 'Class (e.g. SY-A)',
      subjectPlaceholder: 'Subject (e.g. OS)',
      isLabLabel: 'Lab',
      saveBtn: 'Save timetable',
      cancelBtn: 'Cancel',
      validationError: 'Please fix these clashes before saving:',
      emptyRowsError: 'Add at least one session before saving.',
      missingFieldsError: 'Please fill in Class and Subject for every row.',
    },
    noticeHeader: '*Timetable Update*',
    noticeFooter: 'Please note the change and be on time.',
    noticeNoChange: 'No classes are affected. The timetable continues as scheduled.',
    noticeCancelled: 'CANCELLED — no replacement faculty/room available.',
    noticeMovedTo: (newTime, oldTime) => `moved to ${newTime} (was ${oldTime})`,
    noticeFaculty: 'Faculty',
    noticeRoom: 'Room',
  },

  hi: {
    langName: 'हिन्दी',
    settings: 'सेटिंग्स',
    resetDay: 'दिन रीसेट करें',
    login: 'शिक्षक लॉगिन',
    logout: 'लॉग आउट',
    addTimetable: 'तिथि जोड़ें',
    disruptionsLogged: 'बदलाव दर्ज',
    disruptionLogged: 'बदलाव दर्ज',
    scheduleTitle: 'समय-सारिणी',
    sessionsSummary: (total, updated, cancelled) =>
      `${total} कक्षाएं · ${updated} संशोधित · ${cancelled} रद्द`,
    verifiedNoClashes: 'सत्यापित: कोई टकराव नहीं',
    issuesFound: (n) => `${n} समस्या मिली`,
    validatorConflicts: 'सत्यापन में टकराव मिला:',
    viewSchedule: 'शेड्यूल',
    viewTable: 'तालिका',
    noClassesInSlot: (slotLabel) => `${slotLabel} में कोई कक्षा निर्धारित नहीं है`,
    labBadge: 'लैब',
    cancelledBadge: 'रद्द',
    updatedBadge: 'संशोधित',
    scheduledBadge: 'निर्धारित',
    wasLabel: 'पहले',
    tableHeaders: {
      time: 'समय',
      class: 'कक्षा',
      subject: 'विषय',
      faculty: 'शिक्षक',
      room: 'कमरा',
      status: 'स्थिति',
    },
    legend: {
      lecture: 'व्याख्यान',
      lab: 'लैब सत्र',
      changed: 'बदला हुआ भाग ("पहले ..." के साथ)',
      cancelled: 'रद्द / कोई विकल्प नहीं',
      hint: 'बदलाव करने के लिए संदेश लिखें',
    },
    historyTitle: 'अब तक के बदलाव',
    historyCount: (n) => `${n} संदेश`,
    historyEmpty:
      'अभी तक कोई व्यवधान दर्ज नहीं है। हर नया संदेश मौजूदा समय-सारिणी पर लागू होता है और पुराने सुधारों की फिर से जांच करता है।',
    unavailableLabel: 'अनुपलब्ध',
    noChanges: '0 बदलाव',
    sessionsTouched: (n) => `${n} कक्षा प्रभावित`,
    cancelledWord: 'रद्द',
    reportTitle: 'व्यवधान की सूचना दें',
    reportSubtitle:
      'सरल भाषा में लिखें कि कौन से शिक्षक या कमरा अनुपलब्ध है।',
    inputPlaceholder: 'उदा. Patil sir is on leave after 11',
    send: 'भेजें',
    tryExample: 'उदाहरण चुनें:',
    myClassesOnly: 'मेरी कक्षाएं',
    allClasses: 'सभी कक्षाएं',
    signedInAs: 'लॉगिन:',
    quickLeaveBtn: '11 के बाद मेरी छुट्टी दर्ज करें',
    readyTitle: 'समय-सारिणी ठीक करने के लिए तैयार',
    readyBody:
      'ऊपर शिक्षक की अनुपस्थिति या कमरे की समस्या लिखें। सिस्टम बिना टकराव वाला सबसे छोटा समाधान निकालकर छात्र सूचना तैयार करेगा।',
    clarifyTitle: 'स्पष्टीकरण आवश्यक है',
    understoodSoFar: 'अब तक समझा गया:',
    clarifyNote:
      'अधूरी जानकारी पर कोई अनुमान नहीं लगाया जाता, इसलिए समय-सारिणी नहीं बदली गई। इनमें से कोई संदेश आज़माएं:',
    section1: '1. क्या समझा गया',
    section2: '2. प्रभावित कक्षाएं',
    section3: '3. सुझाया गया सुधार',
    section4: '4. छात्र सूचना',
    parserRules: 'नियम-आधारित पार्सर',
    parserLlm: 'LLM JSON + सत्यापित',
    noAffected: 'कोई कक्षा प्रभावित नहीं हुई।',
    earlierFixBroken: 'पुराना सुधार अब मान्य नहीं',
    noChangesNeeded: 'कोई बदलाव आवश्यक नहीं — वर्तमान समय-सारिणी सही है।',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    noTimetableTitle: 'इस तिथि के लिए अभी समय-सारिणी नहीं है',
    noTimetableBody: (dateLabel) =>
      `${dateLabel} के लिए समय-सारिणी जोड़ें या डिफ़ॉल्ट डेमो दिन पर लौटें।`,
    addForDateBtn: (dateLabel) => `${dateLabel} के लिए समय-सारिणी जोड़ें`,
    returnToDefaultBtn: 'मंगलवार 22 पर लौटें',
    deleteDateBtn: 'तिथि हटाएं',
    navTimetable: 'समय-सारिणी',
    viewUpdatedTimetable: 'अपडेटेड समय-सारिणी देखें',
    themes: {
      crimson: 'क्रिमसन लाल',
      ocean: 'नीला सागर',
      emerald: 'हरा पन्ना',
      indigo: 'इंडिगो',
      charcoal: 'चारकोल',
    },
    themeSectionTitle: 'रंग थीम',
    languageSectionTitle: 'भाषा',
    loginModal: {
      title: 'शिक्षक पोर्टल लॉगिन',
      subtitle: 'अपनी कक्षाएं देखें और तुरंत छुट्टी दर्ज करें',
      accountLabel: 'शिक्षक या समन्वयक चुनें',
      coordinatorOption: 'टाइमटेबल समन्वयक (एडमिन)',
      pinLabel: 'डेमो पासकोड (4 अंक)',
      pinPlaceholder: '1234 दर्ज करें',
      signInBtn: 'साइन इन करें',
      cancelBtn: 'रद्द करें',
      demoNote:
        'यह ब्राउज़र में सहेजा जाने वाला डेमो लॉगिन है (किसी सर्वर की ज़रूरत नहीं)। किसी भी खाते के लिए पासकोड 1234 उपयोग करें।',
      invalidPin: 'कृपया साइन इन करने के लिए डेमो पासकोड 1234 दर्ज करें।',
    },
    addModal: {
      title: 'आने वाली तिथि की समय-सारिणी जोड़ें',
      subtitle: 'आपके ब्राउज़र में सुरक्षित सहेजा जाता है',
      dateLabel: 'तिथि चुनें',
      copyDefaultBtn: 'मंगलवार 22 से कॉपी करें',
      sessionsHeading: 'निर्धारित कक्षाएं',
      addRowBtn: 'नई पंक्ति जोड़ें',
      classPlaceholder: 'कक्षा (उदा. SY-A)',
      subjectPlaceholder: 'विषय (उदा. OS)',
      isLabLabel: 'लैब',
      saveBtn: 'समय-सारिणी सहेजें',
      cancelBtn: 'रद्द करें',
      validationError: 'सहेजने से पहले इन टकरावों को ठीक करें:',
      emptyRowsError: 'कृपया कम से कम एक कक्षा जोड़ें।',
      missingFieldsError: 'हर पंक्ति में कक्षा और विषय भरें।',
    },
    noticeHeader: '*समय-सारिणी अपडेट*',
    noticeFooter: 'कृपया बदलाव नोट करें और समय पर उपस्थित रहें।',
    noticeNoChange: 'कोई कक्षा प्रभावित नहीं है। समय-सारिणी यथावत चलेगी।',
    noticeCancelled: 'रद्द — कोई वैकल्पिक शिक्षक या कमरा उपलब्ध नहीं है।',
    noticeMovedTo: (newTime, oldTime) => `नया समय ${newTime} (पहले ${oldTime})`,
    noticeFaculty: 'शिक्षक',
    noticeRoom: 'कमरा',
  },

  mr: {
    langName: 'मराठी',
    settings: 'सेटिंग्ज',
    resetDay: 'दिवस रीसेट करा',
    login: 'प्राध्यापक लॉगिन',
    logout: 'लॉग आउट',
    addTimetable: 'तारीख जोडा',
    disruptionsLogged: 'बदल नोंदवले',
    disruptionLogged: 'बदल नोंदवला',
    scheduleTitle: 'वेळापत्रक',
    sessionsSummary: (total, updated, cancelled) =>
      `${total} तासिका · ${updated} बदललेल्या · ${cancelled} रद्द`,
    verifiedNoClashes: 'पडताळलेले: कोणताही संघर्ष नाही',
    issuesFound: (n) => `${n} अडचण आढळली`,
    validatorConflicts: 'पडताळणीत खालील संघर्ष आढळले:',
    viewSchedule: 'शेड्यूल',
    viewTable: 'तक्ता',
    noClassesInSlot: (slotLabel) => `${slotLabel} मध्ये कोणतीही तासिका नाही`,
    labBadge: 'लॅब',
    cancelledBadge: 'रद्द',
    updatedBadge: 'अद्ययावत',
    scheduledBadge: 'नियोजित',
    wasLabel: 'आधी',
    tableHeaders: {
      time: 'वेळ',
      class: 'वर्ग',
      subject: 'विषय',
      faculty: 'प्राध्यापक',
      room: 'खोली',
      status: 'स्थिती',
    },
    legend: {
      lecture: 'लेक्चर',
      lab: 'लॅब सत्र',
      changed: 'बदललेला तपशील ("आधी ..." सह)',
      cancelled: 'रद्द / पर्याय नाही',
      hint: 'बदल करण्यासाठी संदेश टाइप करा',
    },
    historyTitle: 'आतापर्यंतचे बदल',
    historyCount: (n) => `${n} संदेश`,
    historyEmpty:
      'अद्याप कोणताही बदल नोंदवलेला नाही. प्रत्येक नवीन संदेश सध्याच्या वेळापत्रकावर लागू होतो व आधीच्या बदलांची पुन्हा पडताळणी करतो.',
    unavailableLabel: 'अनुपलब्ध',
    noChanges: '0 बदल',
    sessionsTouched: (n) => `${n} तासिका प्रभावित`,
    cancelledWord: 'रद्द',
    reportTitle: 'बदलाची नोंद करा',
    reportSubtitle:
      'कोणते प्राध्यापक किंवा खोली उपलब्ध नाही ते सोप्या भाषेत लिहा.',
    inputPlaceholder: 'उदा. Patil sir is on leave after 11',
    send: 'पाठवा',
    tryExample: 'उदाहरण निवडा:',
    myClassesOnly: 'माझ्या तासिका',
    allClasses: 'सर्व तासिका',
    signedInAs: 'लॉगिन:',
    quickLeaveBtn: '11 नंतर माझी रजा नोंदवा',
    readyTitle: 'वेळापत्रक दुरुस्त करण्यासाठी तयार',
    readyBody:
      'वर प्राध्यापक रजा किंवा खोलीची अडचण लिहा. सिस्टिम कोणताही संघर्ष नसलेला सोपा उपाय शोधून विद्यार्थ्यांसाठी सूचना तयार करेल.',
    clarifyTitle: 'स्पष्टीकरण आवश्यक आहे',
    understoodSoFar: 'आतापर्यंत समजलेले:',
    clarifyNote:
      'अपूर्ण माहितीवर अंदाज बांधला जात नाही, त्यामुळे वेळापत्रक बदललेले नाही. खालीलपैकी एक संदेश वापरून पहा:',
    section1: '1. काय समजले',
    section2: '2. प्रभावित तासिका',
    section3: '3. सुचवलेला बदल',
    section4: '4. विद्यार्थ्यांसाठी सूचना',
    parserRules: 'नियम-आधारित पार्सर',
    parserLlm: 'LLM JSON + पडताळलेले',
    noAffected: 'कोणत्याही तासिकेवर परिणाम झालेला नाही.',
    earlierFixBroken: 'आधीचा बदल आता वैध नाही',
    noChangesNeeded: 'कोणत्याही बदलाची गरज नाही — सध्याचे वेळापत्रक योग्य आहे.',
    copy: 'कॉपी करा',
    copied: 'कॉपी झाले',
    noTimetableTitle: 'या तारखेचे वेळापत्रक अद्याप जोडलेले नाही',
    noTimetableBody: (dateLabel) =>
      `${dateLabel} साठी वेळापत्रक तयार करा किंवा मंगळवार 22 वर परत जा.`,
    addForDateBtn: (dateLabel) => `${dateLabel} चे वेळापत्रक जोडा`,
    returnToDefaultBtn: 'मंगळवार 22 वर परत जा',
    deleteDateBtn: 'तारीख काढा',
    navTimetable: 'वेळापत्रक',
    viewUpdatedTimetable: 'बदललेले वेळापत्रक पहा',
    themes: {
      crimson: 'क्रिमसन लाल',
      ocean: 'सागर निळा',
      emerald: 'पाचू हिरवा',
      indigo: 'इंडिगो',
      charcoal: 'चारकोल',
    },
    themeSectionTitle: 'रंग थीम',
    languageSectionTitle: 'भाषा',
    loginModal: {
      title: 'प्राध्यापक पोर्टल लॉगिन',
      subtitle: 'तुमच्या तासिका पहा आणि लगेच रजा नोंदवा',
      accountLabel: 'प्राध्यापक किंवा समन्वयक निवडा',
      coordinatorOption: 'वेळापत्रक समन्वयक (अ‍ॅडमिन)',
      pinLabel: 'डेमो पासकोड (4 अंक)',
      pinPlaceholder: '1234 टाका',
      signInBtn: 'साइन इन करा',
      cancelBtn: 'रद्द करा',
      demoNote:
        'हा ब्राउझरमध्ये जतन केलेला डेमो लॉगिन आहे (सर्व्हर आवश्यक नाही). कोणत्याही खात्यासाठी पासकोड 1234 वापरा.',
      invalidPin: 'कृपया साइन इन करण्यासाठी डेमो पासकोड 1234 टाका.',
    },
    addModal: {
      title: 'आगामी तारखेसाठी वेळापत्रक जोडा',
      subtitle: 'तुमच्या ब्राउझरमध्ये स्थानिकरीत्या जतन केले जाते',
      dateLabel: 'तारीख निवडा',
      copyDefaultBtn: 'मंगळवार 22 वरून कॉपी करा',
      sessionsHeading: 'नियोजित तासिका',
      addRowBtn: 'नवीन ओळ जोडा',
      classPlaceholder: 'वर्ग (उदा. SY-A)',
      subjectPlaceholder: 'विषय (उदा. OS)',
      isLabLabel: 'लॅब',
      saveBtn: 'वेळापत्रक जतन करा',
      cancelBtn: 'रद्द करा',
      validationError: 'जतन करण्यापूर्वी हे संघर्ष दुरुस्त करा:',
      emptyRowsError: 'कृपया किमान एक तासिका जोडा.',
      missingFieldsError: 'प्रत्येक ओळीत वर्ग आणि विषय भरा.',
    },
    noticeHeader: '*वेळापत्रक बदल सूचना*',
    noticeFooter: 'कृपया बदलाची नोंद घ्या आणि वेळेवर उपस्थित रहा.',
    noticeNoChange: 'कोणत्याही तासिकेवर परिणाम नाही. वेळापत्रक नियमित राहील.',
    noticeCancelled: 'रद्द — कोणताही पर्यायी प्राध्यापक किंवा खोली उपलब्ध नाही.',
    noticeMovedTo: (newTime, oldTime) => `नवीन वेळ ${newTime} (आधी ${oldTime})`,
    noticeFaculty: 'प्राध्यापक',
    noticeRoom: 'खोली',
  },
};
