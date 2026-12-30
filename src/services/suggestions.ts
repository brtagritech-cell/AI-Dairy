import type {
  NoteItem,
  ReminderItem,
  ShoppingItem,
  SmartSuggestion,
  TodoItem,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function extractPeople(text: string): string[] {
  const people = new Set<string>();
  const skip = new Set([
    'Today',
    'Tomorrow',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
    'Note',
    'Remember',
    'Remind',
    'Buy',
    'Call',
    'Send',
    'Finish',
    'Need',
    'Want',
    'Pick',
    'Check',
    'Pay',
    'Book',
    'Milk',
    'Bread',
    'Coffee',
    'Happy',
    'Birthday',
    'Anniversary',
    'Meeting',
    'Doctor',
    'Dentist',
    'Grocery',
    'Kal',
    'Repu',
    'Naalaiku',
    'Naale',
    'Mañana',
    'Demain',
    'Evening',
    'Morning',
    'Afternoon',
    'Night',
    'Email',
    'Report',
    'Bill',
    'Electricity',
    'Client',
    'Office',
    'Home',
    'Market',
  ]);

  // Relationship keywords
  const relMatches = text.matchAll(/\b(mom|mother|dad|father|sister|brother|wife|husband|partner|boss|uncle|aunt|grandma|grandpa|nani|dadi|amma|appa)\b/gi);
  for (const m of relMatches) {
    const raw = m[1];
    people.add(raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase());
  }

  // Possessive names e.g. "Priya's birthday", "Kiran ka birthday", "Ravi birthday"
  const bdayMatches = text.matchAll(/\b([A-Z][a-z]{2,15})(?:'s|\s+ka|\s+ki|\s+de|\s+du)?\s+(?:birthday|bday|b'day|anniversary|janamdin|party|wedding)\b/g);
  for (const m of bdayMatches) {
    if (!skip.has(m[1])) people.add(m[1]);
  }

  // Action prepositions: "call Ramesh", "send to Neha", "email Arjun", "wish Priya", "meet Sara"
  const actionMatches = text.matchAll(/\b(?:call|text|wish|email|message|meet|visit|ask|thank|for|to|with|about|from)\s+([A-Z][a-z]{2,15})\b/g);
  for (const m of actionMatches) {
    if (!skip.has(m[1])) people.add(m[1]);
  }

  // Preference subjects: "Priya loves...", "Rohit ko ... pasand"
  const prefMatches = text.matchAll(/\b([A-Z][a-z]{2,15})\s+(?:loves|likes|prefers|wants|enjoys|adores|is allergic to|ko|ki)\b/g);
  for (const m of prefMatches) {
    if (!skip.has(m[1])) people.add(m[1]);
  }

  return Array.from(people);
}

export function extractPreferences(text: string): string[] {
  const prefs = new Set<string>();
  const patterns = [
    /\b(?:loves|likes|prefers|wants|enjoys|adores|favourite is|favorite is|fond of)\s+([^.,;!\n]{2,65})/gi,
    /\bko\s+([^.,;!\n]{2,50})\s+(?:pasand|accha)\b/gi,
    /\ballergic to\s+([^.,;!\n]{2,40})/gi,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const cleaned = m[1]
        .replace(/\b(very much|a lot|too|really)\b/gi, '')
        .trim();
      const parts = cleaned.split(/\s*(?:,|and|aur|&)\s*/i);
      for (const p of parts) {
        const trimmed = p.trim();
        if (trimmed.length >= 2 && trimmed.length <= 36) {
          prefs.add(trimmed);
        }
      }
    }
  }
  return Array.from(prefs).slice(0, 6);
}

export function findRelatedNotes(
  person: string | undefined,
  text: string,
  notes: NoteItem[]
): NoteItem[] {
  const terms = new Set<string>();
  if (person) terms.add(person.toLowerCase());
  extractPeople(text).forEach((p) => terms.add(p.toLowerCase()));

  if (terms.size === 0) {
    const words = text
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length >= 5);
    words.slice(0, 3).forEach((w) => terms.add(w));
  }

  return notes.filter((n) => {
    const hay = `${n.title} ${n.content} ${n.people.join(' ')} ${n.tags.join(' ')}`.toLowerCase();
    for (const term of terms) {
      if (term.length >= 3 && hay.includes(term)) return true;
    }
    return false;
  });
}

export function buildBirthdayWish(person: string, notes: NoteItem[]): string {
  const prefs = notes.flatMap((n) => n.preferences).slice(0, 2);
  if (prefs.length > 0) {
    return `Happy Birthday, ${person}! Wishing you a joyful year ahead filled with great memories, laughter, and lots of ${prefs.join(' & ')}. Let's celebrate soon!`;
  }
  return `Happy Birthday, ${person}! Wishing you health, happiness, and an amazing year ahead. Hope your day is truly special!`;
}

export function buildReminderSuggestions(
  reminder: Omit<ReminderItem, 'suggestions'>,
  notes: NoteItem[]
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];
  const person = reminder.person || extractPeople(reminder.title)[0];
  const relatedNotes = findRelatedNotes(person, reminder.title, notes);
  const prefs = relatedNotes.flatMap((n) => n.preferences);

  if (reminder.category === 'birthday') {
    const who = person || 'them';
    const wish = buildBirthdayWish(who, relatedNotes);

    suggestions.push({
      id: makeId('sug'),
      kind: 'wish',
      label: `Send birthday wishes to ${who}`,
      detail: wish,
      actionPayload: {
        type: 'whatsapp',
        message: wish,
        person: who,
      },
    });

    if (prefs.length > 0) {
      const topPref = prefs[0];
      suggestions.push({
        id: makeId('sug'),
        kind: 'memory',
        label: `From your notes: ${who} loves ${prefs.slice(0, 2).join(' & ')}`,
        detail: `Add "${topPref}" straight to your shopping list for ${who}'s birthday surprise.`,
        actionPayload: {
          type: 'add_shopping',
          title: topPref.charAt(0).toUpperCase() + topPref.slice(1),
          category: 'Gifts & Flowers',
          quantity: '1',
          priceEstimate: '₹450–₹900',
          person: who,
        },
      });
    }

    const hasFlowerPref = prefs.some((p) =>
      /rose|lil|tulip|orchid|flower|bouquet|sunflower|jasmine/i.test(p)
    );
    const flowerItem = hasFlowerPref
      ? prefs.find((p) => /rose|lil|tulip|orchid|flower|bouquet|sunflower|jasmine/i.test(p))!
      : 'Fresh flower bouquet (roses or lilies)';

    suggestions.push({
      id: makeId('sug'),
      kind: 'flower',
      label: `Flowers: ${flowerItem}`,
      detail: `Thoughtful same-day flower delivery with a handwritten note for ${who}.`,
      actionPayload: {
        type: 'add_shopping',
        title: `Bouquet of ${flowerItem.replace(/bouquet of\s*/i, '')}`,
        category: 'Gifts & Flowers',
        quantity: '1 bouquet',
        priceEstimate: '₹600–₹1,200',
        person: who,
      },
    });

    const giftIdea =
      prefs.find((p) => !/rose|lil|tulip|orchid|flower|bouquet|sunflower|jasmine/i.test(p)) ||
      'Artisan chocolates & greeting card';
    suggestions.push({
      id: makeId('sug'),
      kind: 'gift',
      label: `Gift idea: ${giftIdea}`,
      detail: `Classic birthday pairing — add to shopping list so you don't forget before evening.`,
      actionPayload: {
        type: 'add_shopping',
        title: `Gift for ${who}: ${giftIdea}`,
        category: 'Gifts & Flowers',
        quantity: '1',
        priceEstimate: '₹500–₹1,500',
        person: who,
      },
    });

    suggestions.push({
      id: makeId('sug'),
      kind: 'add_todo',
      label: `Plan a quick dinner or call with ${who}`,
      detail: `Schedule a 15-minute phone call or cake pickup to make their day memorable.`,
      actionPayload: {
        type: 'add_todo',
        title: `Call ${who} & wish them personally`,
        person: who,
      },
    });
  } else if (reminder.category === 'anniversary') {
    const who = person || 'loved ones';
    const wish = `Happy Anniversary, ${who}! Wishing you both endless joy, love, and many more wonderful years together.`;
    suggestions.push(
      {
        id: makeId('sug'),
        kind: 'wish',
        label: `Send anniversary wishes`,
        detail: wish,
        actionPayload: { type: 'whatsapp', message: wish, person: who },
      },
      {
        id: makeId('sug'),
        kind: 'flower',
        label: `Order anniversary bouquet`,
        detail: `Mixed lilies & roses bouquet with a keepsake card.`,
        actionPayload: {
          type: 'add_shopping',
          title: `Anniversary flower bouquet for ${who}`,
          category: 'Gifts & Flowers',
          quantity: '1 bouquet',
          priceEstimate: '₹900–₹1,600',
          person: who,
        },
      },
      {
        id: makeId('sug'),
        kind: 'gift',
        label: `Add celebration cake`,
        detail: `Book a small cake or dessert box for the evening.`,
        actionPayload: {
          type: 'add_shopping',
          title: `Celebration cake for ${who}`,
          category: 'Gifts & Flowers',
          quantity: '500g',
          priceEstimate: '₹700–₹1,100',
          person: who,
        },
      }
    );
  } else if (reminder.category === 'bill') {
    suggestions.push(
      {
        id: makeId('sug'),
        kind: 'prep',
        label: 'Keep account ID & UPI ready',
        detail: 'Check last month’s bill amount and save the payment confirmation PDF.',
        actionPayload: {
          type: 'add_todo',
          title: `Verify receipt after paying: ${reminder.title}`,
        },
      },
      {
        id: makeId('sug'),
        kind: 'reschedule',
        label: 'Snooze 1 hour',
        detail: 'Remind again in 60 minutes if you are away from your phone/bank app.',
        actionPayload: { type: 'snooze', minutes: 60 },
      }
    );
  } else if (reminder.category === 'appointment') {
    suggestions.push(
      {
        id: makeId('sug'),
        kind: 'prep',
        label: 'Bring reports, ID & medication list',
        detail: relatedNotes.length
          ? `Linked note found: "${relatedNotes[0].title}". Review it before heading out.`
          : 'Pack prescriptions, insurance card, and leave 15 minutes early.',
        actionPayload: {
          type: 'add_todo',
          title: `Prepare documents for ${reminder.title}`,
        },
      },
      {
        id: makeId('sug'),
        kind: 'add_shopping',
        label: 'Pick up pharmacy essentials after?',
        detail: 'Add water bottle or regular medicine refill if needed.',
        actionPayload: {
          type: 'add_shopping',
          title: 'Medicine / pharmacy refill check',
          category: 'Pharmacy',
          quantity: '1',
        },
      }
    );
  } else if (reminder.category === 'call' || reminder.category === 'meeting') {
    const who = person || 'contact';
    suggestions.push(
      {
        id: makeId('sug'),
        kind: 'follow_up',
        label: `Quick heads-up message for ${who}`,
        detail: `Hi ${who}, looking forward to our chat about "${reminder.title}". Let me know if the time still works!`,
        actionPayload: {
          type: 'copy_text',
          message: `Hi ${who}, looking forward to our chat about "${reminder.title}". Let me know if the time still works!`,
        },
      },
      {
        id: makeId('sug'),
        kind: 'prep',
        label: 'Jot 3 key talking points',
        detail: 'Keep your agenda concise so the call ends with clear next actions.',
        actionPayload: {
          type: 'add_todo',
          title: `Prepare 3 talking points for ${reminder.title}`,
        },
      }
    );
  } else {
    suggestions.push({
      id: makeId('sug'),
      kind: 'reschedule',
      label: 'Snooze 30 minutes',
      detail: 'Push this reminder forward if you are in the middle of something.',
      actionPayload: { type: 'snooze', minutes: 30 },
    });
    if (relatedNotes.length > 0) {
      suggestions.push({
        id: makeId('sug'),
        kind: 'memory',
        label: `Related note: ${relatedNotes[0].title}`,
        detail: relatedNotes[0].content.slice(0, 95),
      });
    }
  }

  return suggestions;
}

export function buildTodoSuggestions(
  todo: Omit<TodoItem, 'suggestions'>,
  notes: NoteItem[],
  reminders: ReminderItem[]
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];
  const lower = todo.title.toLowerCase();
  const person = todo.person || extractPeople(todo.title)[0];
  const relatedNotes = findRelatedNotes(person, todo.title, notes);

  if (/deck|report|slides|proposal|presentation|email|invoice/.test(lower)) {
    const msg = person
      ? `Hi ${person}, sharing "${todo.title}" shortly — please let me know if you'd like any quick tweaks.`
      : `Quick update: working on "${todo.title}" and will share it shortly.`;
    suggestions.push({
      id: makeId('sug'),
      kind: 'follow_up',
      label: 'Draft follow-up message',
      detail: msg,
      actionPayload: { type: 'copy_text', message: msg },
    });
    suggestions.push({
      id: makeId('sug'),
      kind: 'prep',
      label: 'Suggested 2-minute checklist',
      detail: 'Double-check numbers, recipient list, and attachment before sending.',
    });
  } else if (/call|phone|ring|speak/.test(lower) && person) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'add_reminder',
      label: `Set a call reminder for ${person}`,
      detail: 'Turn this task into a timed alert so the agent prompts you.',
      actionPayload: {
        type: 'add_reminder',
        title: `Call ${person}`,
        person,
      },
    });
  } else if (/pay|bill|rent|tax|bank/.test(lower)) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'prep',
      label: 'Verify balance & save receipt',
      detail: 'Save the transaction screenshot or PDF inside your personal notes.',
    });
  } else if (/buy|order|pick|gift|shop/.test(lower)) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'add_shopping',
      label: 'Move to Shopping list',
      detail: 'Track it cleanly alongside your store items and pairings.',
      actionPayload: {
        type: 'add_shopping',
        title: todo.title.replace(/^(buy|order|pick up|get)\s+/i, ''),
        category: 'Other',
      },
    });
  }

  if (relatedNotes.length > 0) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'memory',
      label: `Linked note: ${relatedNotes[0].title}`,
      detail: relatedNotes[0].content.slice(0, 90),
    });
  }

  const upcomingBday = reminders.find(
    (r) =>
      r.category === 'birthday' &&
      !r.completed &&
      person &&
      r.person?.toLowerCase() === person.toLowerCase()
  );
  if (upcomingBday) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'wish',
      label: `Also note: ${person}'s birthday is saved`,
      detail: `Combine this follow-up with a birthday wish or gift idea.`,
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'prep',
      label: todo.priority === 'high' ? 'Block 25 min focus sprint' : 'Batch with afternoon errands',
      detail:
        todo.priority === 'high'
          ? 'High priority item — clear this first while your energy is fresh.'
          : 'Group quick low-friction tasks together to finish them faster.',
    });
  }

  return suggestions;
}

export function buildShoppingSuggestions(
  item: Omit<ShoppingItem, 'suggestions'>,
  reminders: ReminderItem[],
  existingItems: { name: string }[]
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];
  const lower = item.name.toLowerCase();
  const hasItem = (kw: string) => existingItems.some((e) => e.name.toLowerCase().includes(kw));

  const pairings: Array<{ match: RegExp; suggest: string; category: string; detail: string; price?: string }> = [
    { match: /milk|doodh|paal/, suggest: 'Whole wheat bread', category: 'Groceries', detail: 'Common breakfast pairing with milk.', price: '₹50' },
    { match: /milk|doodh|paal/, suggest: 'Farm fresh eggs (6 pack)', category: 'Groceries', detail: 'Check if you are running low on eggs too.', price: '₹65' },
    { match: /bread/, suggest: 'Butter or peanut butter', category: 'Groceries', detail: 'Pairs well for quick morning toast.', price: '₹120' },
    { match: /pasta|spaghetti/, suggest: 'Marinara sauce & parmesan', category: 'Groceries', detail: 'Complete your dinner ingredient set.', price: '₹240' },
    { match: /tea|coffee|chai/, suggest: 'Ginger or cardamom biscuits', category: 'Groceries', detail: 'Great pairing with your evening brew.', price: '₹80' },
    { match: /rose|lil|flower|bouquet|orchid|tulip/, suggest: 'Handwritten greeting card', category: 'Gifts & Flowers', detail: 'A small card makes flower bouquets 10x more personal.', price: '₹90' },
    { match: /rose|lil|flower|bouquet|orchid|tulip/, suggest: 'Belgian dark chocolate box', category: 'Gifts & Flowers', detail: 'Popular add-on pairing with flowers for birthdays.', price: '₹420' },
    { match: /cake/, suggest: 'Birthday candles & ribbon knife', category: 'Gifts & Flowers', detail: 'Easy to forget until cake-cutting time!', price: '₹60' },
    { match: /medicine|tablet|paracetamol|balm/, suggest: 'Electrolyte / ORS packets', category: 'Pharmacy', detail: 'Handy home first-aid backup.', price: '₹45' },
    { match: /apple|banana|fruit|orange/, suggest: 'Greek yogurt or honey', category: 'Groceries', detail: 'Makes a quick healthy breakfast bowl.', price: '₹140' },
  ];

  for (const p of pairings) {
    if (p.match.test(lower) && !hasItem(p.suggest.split(' ')[0].toLowerCase())) {
      suggestions.push({
        id: makeId('sug'),
        kind: 'pairing',
        label: `Pair with ${p.suggest}`,
        detail: p.detail,
        actionPayload: {
          type: 'add_shopping',
          title: p.suggest,
          category: p.category,
          quantity: '1',
          priceEstimate: p.price,
        },
      });
      if (suggestions.length >= 2) break;
    }
  }

  // Link to upcoming birthday if category is Gifts & Flowers
  if (item.category === 'Gifts & Flowers') {
    const bday = reminders.find((r) => r.category === 'birthday' && !r.completed);
    if (bday && !item.forPerson) {
      suggestions.push({
        id: makeId('sug'),
        kind: 'memory',
        label: `For ${bday.person || bday.title}?`,
        detail: `You have an upcoming birthday reminder saved — wrap it with a card.`,
      });
    }
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'pairing',
      label: `Compare fresh/local options`,
      detail: `Group ${item.category} items on a single errand run to save time & delivery fees.`,
    });
  }

  return suggestions;
}

export function buildNoteSuggestions(
  note: Omit<NoteItem, 'suggestions'>,
  reminders: ReminderItem[]
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];
  const lower = `${note.title} ${note.content}`.toLowerCase();

  const matchingReminder = reminders.find(
    (r) =>
      r.person &&
      note.people.some((p) => p.toLowerCase() === r.person!.toLowerCase())
  );

  if (matchingReminder) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'memory',
      label: `Linked to ${matchingReminder.title}`,
      detail: `The agent automatically references this note's preferences when ${matchingReminder.title} triggers.`,
    });
  }

  if (note.preferences.length > 0 && !matchingReminder) {
    const person = note.people[0] || 'them';
    suggestions.push({
      id: makeId('sug'),
      kind: 'add_shopping',
      label: `Save "${note.preferences[0]}" as a gift idea`,
      detail: `Keep ${person}'s favorite ready on your shopping list for a surprise occasion.`,
      actionPayload: {
        type: 'add_shopping',
        title: `${note.preferences[0]} (for ${person})`,
        category: 'Gifts & Flowers',
        person,
      },
    });
  }

  if (/birthday|anniversary|checkup|renew|expiry|deadline/.test(lower) && !matchingReminder) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'add_reminder',
      label: 'Create a reminder from this note',
      detail: 'Let the agent monitor this date and proactively remind you.',
      actionPayload: {
        type: 'add_reminder',
        title: note.title,
        person: note.people[0],
      },
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: makeId('sug'),
      kind: 'prep',
      label: 'Searchable memory indexed',
      detail: `Ask the Talk-Back Agent anytime: "What did I note about ${note.people[0] || note.tags[0] || note.title.split(' ')[0]}?"`,
    });
  }

  return suggestions;
}
