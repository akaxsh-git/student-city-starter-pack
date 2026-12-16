import { Calendar } from "./calendar.js";
import { TiffinFacts } from "./tiffin-facts.js";

/**
 * Shows the tiffin service's data in index.html and connects the page's forms.
 *
 * info(), showPlans(), checkTrial() and startTrial() are also what the assistant calls.
 * They return plain JSON. Moving focus and clearing the form stay in the form's own
 * handlers, because the assistant may act while the visitor is typing somewhere else.
 */
export class TiffinPage {
  /** The trial form's fields. Each has the id "trial-" and its name. */
  static FIELDS = ["planId", "startDate", "area", "name", "phone", "address", "note"];

  /** The fields that can be refused. Each has a message element, "trial-<name>-error". */
  static CHECKED = ["planId", "startDate", "area", "name", "phone", "address"];

  /**
   * Create the page controller.
   *
   * :param doc: the page's document
   * :param data: the service's data
   * :param book: the TrialBook that holds the trial requests
   */
  constructor(doc, data, book) {
    this.doc = doc;
    this.data = data;
    this.book = book;
    // The latest trial, shown in the confirmation box.
    this.latest = null;
  }

  // ---- What the assistant and the page share ----

  /**
   * Describe the service and the latest trial started in this tab.
   *
   * :return: the facts as plain JSON
   */
  info() {
    const latest = this.latest && {
      code: this.latest.code,
      plan: this.latest.plan,
      startsOn: this.latest.startsOn,
    };
    return {
      ...TiffinFacts.info(this.data, this.book.openDates()),
      latestTrial: latest,
    };
  }

  /**
   * List the plans that fit. Changes nothing on the page.
   *
   * :param filter: optional diet, maxPrice and mealsPerDay
   * :return: the matching plans
   */
  showPlans(filter) {
    return TiffinFacts.plans(this.data, filter);
  }

  /**
   * Check a trial request without making it.
   *
   * :param request: the request's fields
   * :return: the tidied trial, or a refusal
   */
  checkTrial(request) {
    return this.book.check(request);
  }

  /**
   * Start a trial and show it on the page.
   *
   * :param request: the request's fields
   * :return: the trial with its code, or a refusal that changed nothing
   */
  startTrial(request) {
    const result = this.book.request(request);
    if (result.ok) {
      this.latest = result.trial;
      this.showErrors({});
      this.renderTrial(result);
    }
    return result;
  }

  // ---- Showing the data ----

  /** Fill in the page and connect its forms. */
  start() {
    const data = this.data;
    this.doc.title = `${data.name} · ${data.area}, ${data.city}`;
    this.doc.documentElement.style.setProperty("--brand", data.color);
    this.put("brand", data.name);
    this.put("place", `${data.area} · ${data.city}`);
    this.put("welcome", data.name);
    this.put("tagline", `${data.tagline} ${data.about}`);
    this.put("assistant-heading", `Ask ${data.name}`);
    this.put("footer-address", `${data.name} · ${data.address}, ${data.area}, ${data.city}`);
    this.put("footer-contact", `${data.contact.phone} · ${data.contact.email} · ${data.contact.hours}`);
    this.put("trial-intro", `Not sure yet? Try ${data.trial.days} days of meals first. You pay for the trial on the first delivery, and a monthly plan only if you like it.`);

    const cheapest = Math.min(...data.plans.map((plan) => plan.pricePerMonth));
    this.fill("highlights", [
      `From ${TiffinFacts.rupees(cheapest)} a month`,
      `${data.trial.days}-day trial`,
      `Delivers in ${data.servesAreas.length} areas`,
      data.delivery.fee,
    ].map((text) => this.make("li", text)));

    this.fill("area-list", data.servesAreas.map((area) => this.make("li", area)));
    this.fill("delivery-list", this.pairs({
      "Lunch": data.delivery.windows.Lunch,
      "Dinner": data.delivery.windows.Dinner,
      "Delivery": data.delivery.fee,
      "Dabba": data.delivery.container,
      "Kitchen": `${data.address}, ${data.area}, ${data.city}`,
    }));
    this.fill("rule-list", data.rules.map((rule) => this.make("li", "", [
      this.make("h3", rule.title),
      this.make("p", rule.detail),
    ])));

    this.startPlans();
    this.startMenu();
    this.startTrials();
  }

  /** Show the plans and connect the filter above them. */
  startPlans() {
    this.byId("filter-diet").addEventListener("change", () => this.renderPlans());
    this.byId("filter-price").addEventListener("input", () => this.renderPlans());
    this.byId("plan-filter").addEventListener("submit", (event) => event.preventDefault());
    this.renderPlans();
  }

  /** Show the plans that fit the filter, through the function the assistant calls. */
  renderPlans() {
    const found = this.showPlans({
      diet: this.byId("filter-diet").value || undefined,
      maxPrice: Number(this.byId("filter-price").value) || undefined,
    });
    this.put("plan-note", found.note || "");
    this.fill("plan-list", found.plans.map((plan) => this.planCard(plan)));
  }

  /**
   * Make one plan's card.
   *
   * :param plan: a plan from showPlans()
   * :return: the card
   */
  planCard(plan) {
    const button = this.make("button", "Try this plan");
    button.type = "button";
    button.setAttribute("aria-label", `Try this plan: ${plan.name}`);
    button.addEventListener("click", () => {
      this.byId("trial-planId").value = plan.id;
      this.byId("trial-startDate").focus();
    });
    const badge = this.make("p", plan.diet === "veg" ? "Veg" : "Non-veg");
    badge.className = `badge ${plan.diet === "veg" ? "" : "nonveg"}`;
    const price = this.make("p", `${plan.pricePerMonth} a month`);
    price.className = "rent";
    const trial = this.make("p", `Trial: ${plan.trial}. ${plan.meals.join(" and ")}.`);
    trial.className = "note";
    const card = this.make("article", "", [this.make("h3", plan.name), badge, price, this.make("p", plan.description), trial, button]);
    card.className = `room ${plan.diet === "veg" ? "veg" : "nonveg"}`;
    return card;
  }

  /** Show the week's menu for a diet, and change it with the choice above it. */
  startMenu() {
    this.byId("menu-diet").addEventListener("change", () => this.renderMenu());
    this.renderMenu();
  }

  /** Fill the menu table for the chosen diet. */
  renderMenu() {
    const diet = this.byId("menu-diet").value || "veg";
    this.fill("menu-rows", this.data.menu.map((day) => this.make("tr", "", [
      this.make("th", day.day),
      this.make("td", day.Lunch[diet]),
      this.make("td", day.Dinner[diet]),
    ])));
  }

  /** Fill in the trial form's choices and connect it. */
  startTrials() {
    for (const plan of this.data.plans) {
      this.byId("trial-planId").append(this.option(plan.id, `${plan.name}, ${TiffinFacts.rupees(plan.pricePerMonth)} a month`));
    }
    for (const date of this.book.openDates()) {
      this.byId("trial-startDate").append(this.option(date, Calendar.format(date)));
    }
    for (const area of this.data.servesAreas) {
      this.byId("trial-area").append(this.option(area, area));
    }
    this.byId("trial-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.submitTrial();
    });
  }

  /** Send the form's values through startTrial(), then move focus to the outcome. */
  submitTrial() {
    const request = {};
    for (const field of TiffinPage.FIELDS) {
      request[field] = this.byId(`trial-${field}`).value;
    }
    const result = this.startTrial(request);
    if (!result.ok) {
      this.showErrors(result.errors);
      this.byId(`trial-${result.field}`).focus();
      return;
    }
    for (const field of TiffinPage.FIELDS) {
      this.byId(`trial-${field}`).value = "";
    }
    this.byId("trial-done").focus();
  }

  /**
   * Show the form's messages, and clear those of the fields that are fine.
   *
   * :param errors: a message by field name
   */
  showErrors(errors) {
    for (const field of TiffinPage.CHECKED) {
      const message = this.byId(`trial-${field}-error`);
      message.textContent = errors[field] || "";
      message.hidden = !errors[field];
      this.byId(`trial-${field}`).setAttribute("aria-invalid", String(Boolean(errors[field])));
    }
  }

  /**
   * Show a trial in the confirmation box.
   *
   * :param result: what TrialBook.request() returned
   */
  renderTrial(result) {
    const { trial } = result;
    const details = this.make("dl", "", this.pairs({
      "Code": trial.code,
      "Plan": `${trial.plan} (${trial.meals})`,
      "Starts": `${trial.startsOn}, for ${trial.days} days`,
      "Trial cost": `${trial.cost}. ${trial.payment}.`,
      "Name": trial.name,
      "Mobile": trial.phone,
      "Deliver to": trial.deliverTo,
      "Note": trial.note,
    }));
    details.className = "summary";
    this.fill("trial-done", [this.make("h3", "Trial requested"), details, this.make("p", result.demoNote)]);
    this.byId("trial-done").hidden = false;
  }

  // ---- Small helpers ----

  /**
   * Find an element by id.
   *
   * :param id: the id
   * :return: the element
   */
  byId(id) {
    return this.doc.getElementById(id);
  }

  /**
   * Set an element's text. Text, never HTML, so data cannot add markup to the page.
   *
   * :param id: the element's id
   * :param text: the text
   */
  put(id, text) {
    this.byId(id).textContent = text;
  }

  /**
   * Replace an element's children.
   *
   * :param id: the element's id
   * :param nodes: the new children
   */
  fill(id, nodes) {
    this.byId(id).replaceChildren(...nodes);
  }

  /**
   * Make an element.
   *
   * :param tag: the tag name
   * :param text: its text, or "" when it has children
   * :param children: its children
   * :return: the element
   */
  make(tag, text, children = []) {
    const element = this.doc.createElement(tag);
    if (text) element.textContent = text;
    element.append(...children);
    return element;
  }

  /**
   * Make a choice for a select.
   *
   * :param value: the value
   * :param text: the words shown
   * :return: the option
   */
  option(value, text) {
    const option = this.make("option", text);
    option.value = value;
    return option;
  }

  /**
   * Make the terms and descriptions of a description list, leaving out empty ones.
   *
   * :param details: the text by label
   * :return: the dt and dd elements
   */
  pairs(details) {
    return Object.entries(details)
      .filter(([, text]) => text)
      .flatMap(([label, text]) => [this.make("dt", label), this.make("dd", text)]);
  }
}
