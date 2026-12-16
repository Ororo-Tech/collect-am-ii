export default {
  assistant: {
    description:
      "Frag Sequai in ganz normalen Worten. Es liest deine Buchungen, Kunden und Preise, entwirft die Dokumente und richtet Dinge ein — du behältst die Kontrolle, und nichts geht raus, bevor du es sagst.",
    eyebrow: "Der Assistent",
    mock: {
      ask: "Entwirf Adaezes Buchung",
      draftCustomer: "Adaeze Okafor · Buchung Eventlocation",
      draftTitle: "Rechnung INV-0042",
      edit: "Bearbeiten",
      reply:
        "Ich habe aus dem Paket und den Extras der Buchung eine Rechnung entworfen. Prüfe und sende sie, wenn du bereit bist.",
      review: "Prüfen & senden",
      title: "Frag Sequai",
    },
    points: {
      answer: {
        description:
          "Frag, was fällig ist, wer noch nicht gezahlt hat oder was ein Kunde bestellt hat, und bekomm eine klare Antwort.",
        title: "Antworten zu deinen Verkäufen",
      },
      build: {
        description:
          "Es baut Buchungsformulare, Workflows und deinen Briefkopf aus einem Satz, damit du es nicht musst.",
        title: "Erledigt den Papierkram",
      },
      draft: {
        description:
          "„Entwirf Adaezes Buchung“, und es erstellt das Angebot oder die Rechnung aus deinen Preisen, bereit zum Senden.",
        title: "Entwirft deine Dokumente",
      },
    },
    title: "Ein Assistent, der deine Workflows kennt",
  },
  bookingForms: {
    description:
      "Erfasse Interesse mit einem in Sequai erstellten Buchungsformular — deine Fragen, deine Preise, dein Look. Teile einen Link auf Instagram, WhatsApp oder als QR-Code, und jede Anfrage kommt bepreist und bereit, ein Verkauf zu werden.",
    eyebrow: "Buchungsformulare",
    mock: {
      business: "Eko Hall",
      date: "Wähle dein Datum",
      link: "/book/eko-hall",
      optionOff: "Premium-Paket",
      optionOn: "Standard-Paket",
      question: "Welches Paket möchtest du?",
      responseItem: "Standard-Paket",
      responseName: "Adaeze Okafor",
      responseNew: "Neu",
      responsePriced: "Automatisch bepreist",
      responseTotal: "Gesamt",
      send: "Buchung senden",
    },
    points: {
      availability: {
        description:
          "Lege fest, wie viele Buchungen ein Tag aufnimmt, und sperre Tage. Volle Tage sind nicht wählbar.",
        title: "Nur deine freien Tage",
      },
      priced: {
        description:
          "Verknüpfe Optionen mit deinen Produkten, und jede Antwort kommt bepreist — kein Angebot von Grund auf.",
        title: "Bepreist beim Ausfüllen",
      },
      share: {
        description:
          "Ein Link, ein QR-Code oder ein WhatsApp-Share. Kunden antworten am Handy, ganz ohne Konto.",
        title: "Teile es überall",
      },
    },
    title: "Aus Anfragen werden Chancen",
  },
  cta: {
    buttons: {
      primary: "Loslegen",
      secondary: "Preise ansehen",
    },
    description:
      "Gib deinem Geschäft einen klareren Ablauf und verbringe weniger Zeit damit, jede Transaktion zu koordinieren. Ohne Kreditkarte, und deine Kunden brauchen nie ein Konto.",
    title: "Dein nächster Deal kann sich selbst voranbringen.",
  },
  dealRoom: {
    description:
      "Jeder Deal bekommt einen privaten Link. Dein Kunde öffnet ihn auf jedem Handy oder Laptop, prüft das Angebot, verhandelt, akzeptiert die Bedingungen und bezahlt, ohne sich zu registrieren. So kommt der Deal auf beiden Seiten voran.",
    eyebrow: "Der Deal-Raum",
    mock: {
      accept: "Angebot annehmen",
      business: "Eko Hall",
      document: "Angebot QT-0042",
      lines: {
        caution: "Kaution (erstattbar)",
        chairs: "Chiavari-Stühle × 200",
        hall: "Großer Saal, ganzer Tag",
      },
      purchaseOrder: "Bestellnummer",
      purchaseOrderPlaceholder: "PO-7781",
      suggest: "Änderungen vorschlagen",
      total: "Gesamt",
      validUntil: "Gültig bis 30. November",
    },
    points: {
      accept: {
        description: "Ein Tipp genügt, mit seinem Namen im Verlauf.",
        title: "Angebote annehmen",
      },
      negotiate: {
        description:
          "Bei Schritten, die du erlaubst, kann er andere Mengen oder Preise vorschlagen, die du bestätigst.",
        title: "Verhandeln",
      },
      pay: {
        description:
          "Per Karte oder Überweisung über Paystack oder Stripe. Der Verkauf geht weiter, sobald das Geld da ist.",
        title: "Online bezahlen",
      },
      purchaseOrder: {
        description:
          "Geschäftskunden geben beim Annehmen ihre Bestellnummer und Datei mit.",
        title: "Bestellungen senden",
      },
    },
    title: "Dein Kunde bekommt einen Link, kein Login",
  },
  faq: {
    items: [
      {
        answer:
          "In ganz normalen Worten. Bitte ihn, eine Buchung zu entwerfen, zu sagen, was fällig ist oder wer noch nicht gezahlt hat, oder ein Formular oder einen Workflow zu bauen. Er liest deine eigenen Buchungen, Kunden und Preise, handelt nur anhand strukturierter Angaben, nie anhand von Freitext, und nichts wird gesendet, bevor du bestätigst.",
        question: "Was kann der KI-Assistent?",
      },
      {
        answer:
          "Baue ein Buchungsformular mit deinen Fragen und Preisen, veröffentliche es und teile den Link oder seinen QR-Code. Antworten kommen bepreist in dein Postfach, und ein Formular kann den Verkauf entwerfen oder von selbst starten.",
        question: "Wie funktionieren Buchungsformulare?",
      },
      {
        answer:
          "Nein. Jeder Verkauf hat einen eigenen privaten Link. Dein Kunde öffnet ihn, um Dokumente zu lesen, anzunehmen, zu verhandeln, zu bezahlen und Belege herunterzuladen, ganz ohne Konto oder Passwort.",
        question: "Brauchen meine Kunden ein Konto?",
      },
      {
        answer:
          "Verbinde Paystack oder Stripe, dann können Kunden im Verkaufsraum per Karte oder Überweisung zahlen. Du kannst auch Bargeld oder Überweisungen erfassen, die du selbst erhalten hast, und der Verkauf geht genauso weiter.",
        question: "Wie bezahlen Kunden?",
      },
      {
        answer:
          "Wähle einen fertigen Workflow für deine Branche und passe ihn an, oder baue deinen eigenen aus Dokumenten, Zahlungen, Belegen und Kautionserstattungen. Bearbeite ihn als Liste oder auf einer Arbeitsfläche.",
        question: "Was ist ein Workflow?",
      },
    ],
    title: "Fragen und Antworten",
  },
  features: {
    eyebrow: "Alles rund um den Deal",
    items: {
      caution: {
        description:
          "Halte eine erstattbare Kaution, ziehe Schäden mit Foto- und Videonachweis ab und erstatte auf das Konto, das dein Kunde angibt.",
        title: "Kautionen und Erstattungen",
      },
      dashboard: {
        description:
          "Angebote, die auf Kunden warten, fällige Zahlungen und offene Kautionen, alles auf einen Blick.",
        title: "Ein Dashboard, das dir sagt, was ansteht",
      },
      emails: {
        description:
          "Dokumente, Belege und Updates gehen in deinem Namen raus, und Antworten landen in deinem Postfach.",
        title: "E-Mails, die sich selbst senden",
      },
      products: {
        description:
          "Speichere einmal, was du verkaufst, und füge es mit einem Klick zu jedem Verkauf hinzu, oder tippe eine eigene Position.",
        title: "Produktkatalog",
      },
      team: {
        description:
          "Lade Teammitglieder als Inhaber, Admins oder Mitglieder ein, jeweils mit den passenden Rechten.",
        title: "Für Teams gemacht",
      },
      templates: {
        description:
          "Dein Logo, deine Farben und Bedingungen auf jedem Angebot, jeder Rechnung und jedem Beleg, mit PDF zum Herunterladen.",
        title: "Dokumente im eigenen Look",
      },
      timeline: {
        description:
          "Jeder Aufruf, jede Annahme, Zahlung und Änderung wird festgehalten, damit du immer weißt, wo ein Verkauf steht.",
        title: "Der ganze Verlauf",
      },
    },
    title: "Um den Rest ist schon gesorgt",
  },
  footer: {
    copyright: "© {{year}} Sequai. Alle Rechte vorbehalten.",
    links: {
      documentation: "Dokumentation",
      pricing: "Preise",
      privacy: "Datenschutz",
      terms: "AGB",
    },
    nav: "Fußzeile",
    social: {
      github: "Github",
      linkedin: "LinkedIn",
      twitter: "X, ehemals Twitter",
    },
    tagline:
      "Jeder Deal kommt voran. Buchungen, Angebote, Rechnungen, Zahlungen und Belege in einem verbundenen Ablauf.",
  },
  header: {
    login: "Anmelden",
    mainNav: "Hauptnavigation",
    navLinks: {
      assistant: "Assistent",
      documentation: "Doku",
      features: "Funktionen",
      howItWorks: "So funktioniert's",
      pricing: "Preise",
    },
    openMenu: "Navigationsmenü öffnen",
    register: "Loslegen",
  },
  hero: {
    badge: "Strukturierter Schwung für jeden Deal",
    cta: {
      primary: "Loslegen",
      secondary: "So funktioniert's",
    },
    description:
      "Mach aus Kundenanfragen abgeschlossene Verkäufe, mit einem Geschäftsablauf, der von selbst läuft. Sequai verbindet jeden Schritt, von der ersten Interaktion bis zur letzten Zahlung, und du behältst die Kontrolle.",
    mock: {
      assistantName: "Frag Sequai",
      assistantPrompt: "Entwirf Adaezes Buchung",
      customer: "Adaeze Okafor",
      dealTitle: "Saalbuchung · 14. Dezember",
      draftDoc: "Rechnung INV-0042",
      draftReady: "Bereit zum Senden",
      open: "Offen",
      paid: "{{amount}} bezahlt",
      paidNote: "Beleg automatisch gesendet",
      states: {
        accepted: "Angenommen",
        automatic: "Wird automatisch gesendet",
        sent: "Gesendet",
      },
      steps: {
        invoice: "Buchungsrechnung",
        payment: "Zahlung",
        quote: "Angebot",
        receipt: "Beleg",
      },
      workflow: "Buchung Eventlocation",
    },
    note: "Kostenlos starten. Ohne Kreditkarte.",
    title: "Jeder Deal, <1>kommt voran.</1>",
  },
  howItWorks: {
    eyebrow: "So funktioniert's",
    steps: {
      deal: {
        description:
          "Wähle einen Kunden und füge Produkte hinzu, oder lass ein Buchungsformular ihn starten. Das erste Dokument ist bereit zum Prüfen und Senden.",
        title: "Verkauf starten, oder ein Formular",
      },
      run: {
        description:
          "Sobald dein Kunde annimmt und bezahlt, geht das nächste Dokument von selbst raus. Du greifst nur ein, wenn du gebraucht wirst.",
        title: "Laufen lassen",
      },
      workflow: {
        description:
          "Wähle einen fertigen Workflow für deine Branche oder baue deinen eigenen, als Liste oder auf einer Arbeitsfläche.",
        title: "Abbilden, wie du verkaufst",
      },
    },
    title: "Einmal einrichten. Jeder Deal folgt dem Ablauf.",
  },
  meta: {
    description:
      "Richte deinen Verkaufsprozess einmal ein, und jeder Deal folgt ihm. Sequai verbindet Buchungsformulare, Angebote, Rechnungen, Zahlungen und Belege, und du greifst nur ein, wenn etwas dich braucht.",
    title: "Sequai — Jeder Deal kommt voran.",
  },
  trades: {
    items: {
      agency: "Agenturen",
      catering: "Catering",
      construction: "Bau",
      eventCentre: "Eventlocations",
      freelance: "Freiberufler",
      madeToOrder: "Auftragsfertigung",
      photography: "Fotografie",
      shop: "Shops",
      shortLet: "Ferienwohnungen",
      supply: "B2B-Lieferung",
      wholesale: "Großhandel auf Rechnung",
    },
    title: "Fertige Workflows für",
  },
};
