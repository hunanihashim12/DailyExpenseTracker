// Keyword -> default category name, used by the rule-based parser to guess
// a category when the user doesn't state one explicitly.
export const CATEGORY_KEYWORDS: Record<string, string> = {
  pizza: "Food & Dining", restaurant: "Food & Dining", lunch: "Food & Dining",
  dinner: "Food & Dining", breakfast: "Food & Dining", coffee: "Food & Dining",
  cafe: "Food & Dining", swiggy: "Food & Dining", zomato: "Food & Dining",
  food: "Food & Dining", burger: "Food & Dining", tea: "Food & Dining",

  grocery: "Groceries", groceries: "Groceries", supermarket: "Groceries",
  vegetables: "Groceries", bigbasket: "Groceries",

  uber: "Transportation", ola: "Transportation", taxi: "Transportation",
  cab: "Transportation", bus: "Transportation", metro: "Transportation",
  train: "Transportation", auto: "Transportation",

  petrol: "Fuel", diesel: "Fuel", fuel: "Fuel", gas: "Fuel",

  shirt: "Clothing", shoes: "Clothing", clothes: "Clothing", jeans: "Clothing",
  "h&m": "Clothing", zara: "Clothing",

  amazon: "Shopping", flipkart: "Shopping", shopping: "Shopping",

  movie: "Entertainment", netflix: "Subscriptions", spotify: "Subscriptions",
  concert: "Entertainment", cinema: "Entertainment", subscription: "Subscriptions",

  electricity: "Bills & Utilities", "electricity bill": "Bills & Utilities",
  water: "Bills & Utilities", internet: "Bills & Utilities", wifi: "Bills & Utilities",
  broadband: "Bills & Utilities", rent: "Bills & Utilities", bill: "Bills & Utilities",

  school: "Education", college: "Education", course: "Education",
  book: "Education", books: "Education", tuition: "Education",

  doctor: "Healthcare", medicine: "Healthcare", pharmacy: "Healthcare",
  hospital: "Healthcare", medical: "Healthcare",

  flight: "Travel", hotel: "Travel", trip: "Travel", vacation: "Travel",

  salon: "Personal Care", haircut: "Personal Care", spa: "Personal Care",

  laptop: "Electronics", phone: "Electronics", mobile: "Electronics",
  charger: "Electronics", headphones: "Electronics",

  gift: "Gifts", present: "Gifts",

  salary: "Salary", paycheck: "Salary", payroll: "Salary",
};

export function guessCategory(text: string): string | null {
  const lower = text.toLowerCase();
  for (const keyword of Object.keys(CATEGORY_KEYWORDS).sort((a, b) => b.length - a.length)) {
    if (lower.includes(keyword)) return CATEGORY_KEYWORDS[keyword];
  }
  return null;
}
