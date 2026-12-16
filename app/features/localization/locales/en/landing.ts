export default {
  assistant: {
    description:
      "Ask Sequai in plain words. It knows the workflows you've set up and reads your bookings, customers and prices, then drafts the documents and sets things up — you stay in control, and nothing goes out until you say so.",
    eyebrow: "The assistant",
    mock: {
      ask: "Draft Adaeze's booking",
      draftCustomer: "Adaeze Okafor · Event booking",
      draftTitle: "Invoice INV-0042",
      edit: "Edit",
      reply:
        "I've drafted an invoice from the booking's package and extras. Review and send when you're ready.",
      review: "Review & send",
      title: "Ask Sequai",
    },
    points: {
      answer: {
        description:
          "Ask what's due, who hasn't paid or what a customer ordered, and get a straight answer.",
        title: "Answers about your sales",
      },
      build: {
        description:
          "It builds booking forms, workflows and your letterhead from a sentence, so you don't have to.",
        title: "Sets up the busywork",
      },
      draft: {
        description:
          "“Draft Adaeze's booking” and it prepares the quote or invoice from your prices, ready to send.",
        title: "Drafts your documents",
      },
    },
    title: "An assistant that knows your workflows",
  },
  bookingForms: {
    description:
      "Capture interest with a booking form built in Sequai — your questions, your prices, your branding. Share one link on Instagram, WhatsApp or a QR code, and every enquiry arrives priced and ready to become a sale.",
    eyebrow: "Booking forms",
    mock: {
      business: "Eko Hall",
      date: "Choose your date",
      link: "/book/eko-hall",
      optionOff: "Premium package",
      optionOn: "Standard package",
      question: "Which package would you like?",
      responseItem: "Standard package",
      responseName: "Adaeze Okafor",
      responseNew: "New",
      responsePriced: "Priced automatically",
      responseTotal: "Total",
      send: "Send booking",
    },
    points: {
      availability: {
        description:
          "Set how many bookings a day can take and block dates. Full days can't be picked.",
        title: "Only your free dates",
      },
      priced: {
        description:
          "Link options to your products and every response comes in costed — no quoting from scratch.",
        title: "Priced as they answer",
      },
      share: {
        description:
          "A link, a QR code or a WhatsApp share. Customers answer on their phone, with no account.",
        title: "Share it anywhere",
      },
    },
    title: "Turn enquiries into opportunities",
  },
  cta: {
    buttons: {
      primary: "Get started",
      secondary: "See pricing",
    },
    description:
      "Give your business a clearer process and spend less time coordinating every transaction. No card needed, and your customers never need an account.",
    title: "Your next deal can move itself forward.",
  },
  dealRoom: {
    description:
      "Every deal gets a private link. Your customer opens it on any phone or laptop to review the offer, negotiate, accept terms and pay, without signing up. The deal moves forward on both sides.",
    eyebrow: "The deal room",
    mock: {
      accept: "Accept quote",
      business: "Eko Hall",
      document: "Quote QT-0042",
      lines: {
        caution: "Caution fee (refundable)",
        chairs: "Chiavari chairs × 200",
        hall: "Main hall, full day",
      },
      purchaseOrder: "Purchase order number",
      purchaseOrderPlaceholder: "PO-7781",
      suggest: "Suggest changes",
      total: "Total",
      validUntil: "Valid until 30 November",
    },
    points: {
      accept: {
        description: "One tap to accept, with their name on the record.",
        title: "Accept quotes",
      },
      negotiate: {
        description:
          "On steps you allow, they can propose different quantities or prices for you to approve.",
        title: "Negotiate",
      },
      pay: {
        description:
          "By card or bank transfer through Paystack or Stripe. The sale moves on when the money lands.",
        title: "Pay online",
      },
      purchaseOrder: {
        description:
          "Business customers attach their PO number and file when they accept.",
        title: "Send purchase orders",
      },
    },
    title: "Your customer gets a link, not a login",
  },
  faq: {
    items: [
      {
        answer:
          "In plain words. Ask it to draft a booking, say what's due or who hasn't paid, or to build a form or workflow. It reads your own bookings, customers and prices and only acts on structured details, never free text, and nothing is sent until you confirm.",
        question: "What can the AI assistant do?",
      },
      {
        answer:
          "Build a booking form with your questions and prices, publish it, and share the link or its QR code. Responses arrive priced in your inbox, and a form can draft the sale or start it on its own.",
        question: "How do booking forms work?",
      },
      {
        answer:
          "No. Each sale has its own private link. Your customer opens it to read documents, accept, negotiate, pay and download receipts, with no account or password.",
        question: "Do my customers need an account?",
      },
      {
        answer:
          "Connect Paystack or Stripe and customers can pay by card or bank transfer from the sale room. You can also record cash or transfers you received yourself, and the sale moves on just the same.",
        question: "How do customers pay?",
      },
      {
        answer:
          "Pick one of the ready-made workflows for your trade and adjust it, or build your own from documents, payments, receipts and caution refunds. Edit it as a list of steps or on a canvas.",
        question: "What is a workflow?",
      },
    ],
    title: "Questions, answered",
  },
  features: {
    eyebrow: "Everything around the deal",
    items: {
      caution: {
        description:
          "Hold a refundable caution, deduct for damage with photo and video proof, and refund to the account your customer gives.",
        title: "Caution fees and refunds",
      },
      dashboard: {
        description:
          "Quotes waiting on customers, payments due and cautions to settle, all on one screen.",
        title: "A dashboard that tells you what's next",
      },
      emails: {
        description:
          "Documents, receipts and updates go out in your name, and replies land in your inbox.",
        title: "Emails that send themselves",
      },
      products: {
        description:
          "Save what you sell once and add it to any sale in a click, or type a custom line.",
        title: "Product catalogue",
      },
      team: {
        description:
          "Invite teammates as owners, admins or members, each with the right access.",
        title: "Built for teams",
      },
      templates: {
        description:
          "Your logo, colours and terms on every quote, invoice and receipt, with a PDF to download.",
        title: "Branded documents",
      },
      timeline: {
        description:
          "Every view, acceptance, payment and change is recorded, so you always know where a sale stands.",
        title: "A full history",
      },
    },
    title: "The rest is already taken care of",
  },
  footer: {
    copyright: "© {{year}} Sequai. All rights reserved.",
    links: {
      documentation: "Documentation",
      pricing: "Pricing",
      privacy: "Privacy",
      terms: "Terms",
    },
    nav: "Footer",
    social: {
      github: "Github",
      linkedin: "LinkedIn",
      twitter: "X formerly known as Twitter",
    },
    tagline:
      "Every deal, moving forward. Bookings, quotes, invoices, payments and receipts in one connected process.",
  },
  header: {
    login: "Log in",
    mainNav: "Main",
    navLinks: {
      assistant: "Assistant",
      documentation: "Docs",
      features: "Features",
      howItWorks: "How it works",
      pricing: "Pricing",
    },
    openMenu: "Open navigation menu",
    register: "Get started",
  },
  hero: {
    badge: "Structured momentum for every deal",
    cta: {
      primary: "Get started",
      secondary: "See how it works",
    },
    description:
      "Turn customer enquiries into completed sales with a business process that runs itself. Sequai connects every step, from the first interaction to the final payment, while keeping you in control.",
    mock: {
      assistantName: "Ask Sequai",
      assistantPrompt: "Draft Adaeze's booking",
      customer: "Adaeze Okafor",
      dealTitle: "Hall booking · 14 December",
      draftDoc: "Invoice INV-0042",
      draftReady: "Ready to send",
      open: "Open",
      paid: "{{amount}} paid",
      paidNote: "Receipt sent automatically",
      states: {
        accepted: "Accepted",
        automatic: "Sent automatically",
        sent: "Sent",
      },
      steps: {
        invoice: "Booking invoice",
        payment: "Payment",
        quote: "Quote",
        receipt: "Receipt",
      },
      workflow: "Event booking",
    },
    note: "Free to start. No card needed.",
    title: "Every deal, <1>moving forward.</1>",
  },
  howItWorks: {
    eyebrow: "How it works",
    steps: {
      deal: {
        description:
          "Pick a customer and add products, or let a booking form start it for you. The first document is ready to check and send.",
        title: "Start a sale, or let a form",
      },
      run: {
        description:
          "As your customer accepts and pays, the next document goes out by itself. You only step in when something needs you.",
        title: "Let it run",
      },
      workflow: {
        description:
          "Choose a ready-made workflow for your trade or build your own, as a list of steps or on a canvas.",
        title: "Map how you sell",
      },
    },
    title: "Set up your process once. Let every deal follow it.",
  },
  meta: {
    description:
      "Set up your sales process once and every deal follows it. Sequai connects booking forms, quotes, invoices, payments and receipts, and you step in only when something needs you.",
    title: "Sequai — Every deal, moving forward.",
  },
  trades: {
    items: {
      agency: "Agencies",
      catering: "Catering",
      construction: "Construction",
      eventCentre: "Event centres",
      freelance: "Freelancers",
      madeToOrder: "Made to order",
      photography: "Photography",
      shop: "Shops",
      shortLet: "Short-let stays",
      supply: "B2B supply",
      wholesale: "Wholesale on credit",
    },
    title: "Ready-made workflows for",
  },
};
