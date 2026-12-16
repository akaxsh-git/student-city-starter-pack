import { Calendar } from "./calendar.js";
import { ScooterFacts } from "./scooter-facts.js";

/**
 * Shows the shop's data in index.html and connects the page's forms.
 *
 * info(), showScooters(), checkPickup() and bookPickup() are also what the assistant
 * calls. They return plain JSON. Moving focus and clearing the form stay in the form's
 * own handlers, because the assistant may act while the visitor is typing somewhere else.
 */
export class ScooterPage {
  /** The pickup form's fields. Each has the id "pickup-" and its name. */
  static FIELDS = ["scooterId", "months", "date", "slot", "name", "phone", "hasLicence", "note"];

  /** The fields that can be refused. Each has a message element, "pickup-<name>-error". */
  static CHECKED = ["scooterId", "months", "date", "slot", "name", "phone", "hasLicence"];

  /**
   * Create the page controller.
   *
   * :param doc: the page's document
   * :param data: the shop's data
   * :param book: the PickupBook that holds the pickup bookings
   */
  constructor(doc, data, book) {
    this.doc = doc;
    this.data = data;
    this.book = book;
    // The latest booking, shown in the confirmation box.
    this.latest = null;
  }

  // ---- What the assistant and the page share ----

  /**
   * Describe the shop and the latest pickup booked in this tab.
   *
   * :return: the facts as plain JSON
   */
  info() {
    const latest = this.latest && {
      code: this.latest.code,
      scooter: this.latest.scooter,
      date: this.latest.date,
      time: this.latest.time,
    };
    return {
      ...ScooterFacts.info(this.data, this.book.openDates()),
      latestPickup: latest,
    };
  }

  /**
   * List the scooters that fit. Changes nothing on the page.
   *
   * :param filter: optional kind and maxPrice
   * :return: the matching scooters
   */
  showScooters(filter) {
    return ScooterFacts.scooters(this.data, filter);
  }

  /**
   * Check a pickup booking without making it.
   *
   * :param request: the booking's fields
   * :return: the tidied booking, or a refusal
   */
  checkPickup(request) {
    return this.book.check(request);
  }

  /**
   * Book a pickup and show it on the page.
   *
   * :param request: the booking's fields
   * :return: the booking with its code, or a refusal that changed nothing
   */
  bookPickup(request) {
    const result = this.book.request(request);
    if (result.ok) {
      this.latest = result.booking;
      this.showErrors({});
      this.renderPickup(result);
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
    this.put("pickup-intro", `Pick up your scooter at our shop on ${data.address}, ${data.area}. Bring the documents listed above. You pay the first month and the refundable deposit when you pick it up.`);

    const cheapest = Math.min(...data.scooters.map((scooter) => scooter.pricePerMonth));
    const free = data.scooters.reduce((sum, scooter) => sum + scooter.free, 0);
    this.fill("highlights", [
      `From ${ScooterFacts.rupees(cheapest)} a month`,
      free ? `${free} scooters free` : "All rented out right now",
      `${data.includedInRent.slice(0, 2).map((item, index) => (index ? item.toLowerCase() : item)).join(" and ")} included`,
      `${ScooterFacts.rupees(data.deposit)} refundable deposit`,
    ].map((text) => this.make("li", text)));

    this.fill("document-list", data.documents.map((document) => this.make("li", "", [this.make("h3", document)])));
    this.fill("cost-list", this.pairs({
      "In the rent": data.includedInRent.join(", "),
      "Deposit": `${ScooterFacts.rupees(data.deposit)}, returned when you return the scooter`,
      "Fuel": data.fuel,
      "Shop": `${data.address}, ${data.area}, ${data.city}`,
    }));
    this.fill("rule-list", data.rules.map((rule) => this.make("li", "", [
      this.make("h3", rule.title),
      this.make("p", rule.detail),
    ])));

    this.startScooters();
    this.startPickups();
  }

  /** Show the scooters and connect the filter above them. */
  startScooters() {
    this.byId("filter-kind").addEventListener("change", () => this.renderScooters());
    this.byId("filter-price").addEventListener("input", () => this.renderScooters());
    this.byId("scooter-filter").addEventListener("submit", (event) => event.preventDefault());
    this.renderScooters();
  }

  /** Show the scooters that fit the filter, through the function the assistant calls. */
  renderScooters() {
    const found = this.showScooters({
      kind: this.byId("filter-kind").value || undefined,
      maxPrice: Number(this.byId("filter-price").value) || undefined,
    });
    this.put("scooter-note", found.note || "");
    this.fill("scooter-list", found.scooters.map((scooter) => this.scooterCard(scooter)));
  }

  /**
   * Make one scooter's card.
   *
   * :param scooter: a scooter from showScooters()
   * :return: the card
   */
  scooterCard(scooter) {
    const none = scooter.free === 0;
    const button = this.make("button", none ? "Not free right now" : "Book a pickup");
    button.type = "button";
    button.disabled = none;
    button.setAttribute("aria-label", `${button.textContent}: ${scooter.name}`);
    button.addEventListener("click", () => {
      this.byId("pickup-scooterId").value = scooter.id;
      this.byId("pickup-months").focus();
    });
    const badge = this.make("p", none ? "None free" : `${scooter.free} free`);
    badge.className = none ? "badge full" : "badge";
    const price = this.make("p", `${scooter.pricePerMonth} a month`);
    price.className = "rent";
    const first = this.make("p", `${scooter.payOnPickup} on pickup, which is the first month and a ${scooter.deposit} deposit.`);
    first.className = "note";
    const kilometres = this.make("p", `${scooter.includedKm}, then ${scooter.extraKm}.`);
    kilometres.className = "note";
    const features = this.make("ul", "", scooter.features.map((feature) => this.make("li", feature)));
    features.className = "amenities";
    const card = this.make("article", "", [this.make("h3", scooter.name), badge, price, first, kilometres, features, button]);
    card.className = `room ${scooter.kind}`;
    return card;
  }

  /** Fill in the pickup form's choices and connect it. */
  startPickups() {
    for (const scooter of this.data.scooters) {
      if (scooter.free > 0) {
        this.byId("pickup-scooterId").append(this.option(scooter.id, `${scooter.name}, ${ScooterFacts.rupees(scooter.pricePerMonth)} a month`));
      }
    }
    for (let months = this.data.months.min; months <= this.data.months.max; months += 1) {
      this.byId("pickup-months").append(this.option(String(months), months === 1 ? "1 month" : `${months} months`));
    }
    for (const date of this.book.openDates()) {
      this.byId("pickup-date").append(this.option(date, Calendar.format(date)));
    }
    for (const slot of this.data.pickup.slots) {
      this.byId("pickup-slot").append(this.option(slot, slot));
    }
    this.byId("pickup-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.submitPickup();
    });
  }

  /** Send the form's values through bookPickup(), then move focus to the outcome. */
  submitPickup() {
    const request = {};
    for (const field of ScooterPage.FIELDS) {
      request[field] = this.byId(`pickup-${field}`).value;
    }
    // The form's choices are text. The booking rules want a number and a yes or no.
    request.months = request.months === "" ? undefined : Number(request.months);
    request.hasLicence = request.hasLicence === "yes" ? true : request.hasLicence === "no" ? false : undefined;
    const result = this.bookPickup(request);
    if (!result.ok) {
      this.showErrors(result.errors);
      this.byId(`pickup-${result.field}`).focus();
      return;
    }
    for (const field of ScooterPage.FIELDS) {
      this.byId(`pickup-${field}`).value = "";
    }
    this.byId("pickup-done").focus();
  }

  /**
   * Show the form's messages, and clear those of the fields that are fine.
   *
   * :param errors: a message by field name
   */
  showErrors(errors) {
    for (const field of ScooterPage.CHECKED) {
      const message = this.byId(`pickup-${field}-error`);
      message.textContent = errors[field] || "";
      message.hidden = !errors[field];
      this.byId(`pickup-${field}`).setAttribute("aria-invalid", String(Boolean(errors[field])));
    }
  }

  /**
   * Show a booking in the confirmation box.
   *
   * :param result: what PickupBook.request() returned
   */
  renderPickup(result) {
    const { booking } = result;
    const details = this.make("dl", "", this.pairs({
      "Code": booking.code,
      "Scooter": `${booking.scooter}, ${booking.rentPerMonth} a month for ${booking.months} ${booking.months === 1 ? "month" : "months"}`,
      "Pickup": `${booking.date}, ${booking.time}`,
      "Pay on pickup": `${booking.payOnPickup} (first month and a ${booking.deposit} deposit)`,
      "Bring": booking.bring.join(", "),
      "Name": booking.name,
      "Mobile": booking.phone,
      "Note": booking.note,
    }));
    details.className = "summary";
    this.fill("pickup-done", [this.make("h3", "Pickup booked"), details, this.make("p", result.demoNote)]);
    this.byId("pickup-done").hidden = false;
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
