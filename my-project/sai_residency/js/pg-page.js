import { Calendar } from "./calendar.js";
import { PgFacts } from "./pg-facts.js";

/**
 * Shows the PG's data in index.html and connects the page's forms.
 *
 * info(), showRooms(), checkVisit() and requestVisit() are also what the assistant calls.
 * They return plain JSON. Moving focus and clearing the form stay in the form's own
 * handlers, because the assistant may act while the visitor is typing somewhere else.
 */
export class PgPage {
  /** The visit form's fields. Each has the id "visit-" and its name. */
  static FIELDS = ["roomId", "date", "slot", "name", "phone", "college", "note"];

  /** The fields that can be refused. Each has a message element, "visit-<name>-error". */
  static CHECKED = ["roomId", "date", "slot", "name", "phone"];

  /**
   * Create the page controller.
   *
   * :param doc: the page's document
   * :param data: the PG's data
   * :param book: the VisitBook that holds the visit requests
   */
  constructor(doc, data, book) {
    this.doc = doc;
    this.data = data;
    this.book = book;
    // The latest request, shown in the confirmation box.
    this.latest = null;
  }

  // ---- What the assistant and the page share ----

  /**
   * Describe the PG and the latest visit request made in this tab.
   *
   * :return: the facts as plain JSON
   */
  info() {
    const latest = this.latest && {
      code: this.latest.code,
      room: this.latest.room,
      date: this.latest.date,
      time: this.latest.time,
    };
    return {
      ...PgFacts.info(this.data, this.book.openDates()),
      latestVisitRequest: latest,
    };
  }

  /**
   * List the rooms that fit. Changes nothing on the page.
   *
   * :param filter: optional maxRent and sharing
   * :return: the matching rooms
   */
  showRooms(filter) {
    return PgFacts.rooms(this.data, filter);
  }

  /**
   * Check a visit request without making it.
   *
   * :param request: the request's fields
   * :return: the tidied visit, or a refusal
   */
  checkVisit(request) {
    return this.book.check(request);
  }

  /**
   * Request a visit and show it on the page.
   *
   * :param request: the request's fields
   * :return: the visit with its code, or a refusal that changed nothing
   */
  requestVisit(request) {
    const result = this.book.request(request);
    if (result.ok) {
      this.latest = result.visit;
      this.showErrors({});
      this.renderVisit(result);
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

    const cheapest = Math.min(...data.rooms.map((room) => room.rentPerMonth));
    const free = data.rooms.reduce((sum, room) => sum + room.bedsFree, 0);
    this.fill("highlights", [
      `From ${PgFacts.rupees(cheapest)} a month`,
      free ? `${free} ${free === 1 ? "bed" : "beds"} free` : "Full right now",
      data.openTo,
      data.food.included ? "Meals included" : "Meals not included",
    ].map((text) => this.make("li", text)));

    this.fill("college-list", data.nearbyColleges.map((college) => this.make("li", "", [
      this.make("h3", college.name),
      this.make("p", `${college.distanceKm} km · ${college.howToReach}`),
    ])));
    this.fill("cost-list", this.pairs({
      "In the rent": data.includedInRent.join(", "),
      "Deposit": `${data.costs.depositMonths} months' rent`,
      "Electricity": data.costs.electricity,
      "Food": data.food.note,
      "Parking": data.parking,
      "Moving out": `Tell us ${data.costs.noticeDays} days before`,
    }));
    this.fill("rule-list", data.rules.map((rule) => this.make("li", "", [
      this.make("h3", rule.title),
      this.make("p", rule.detail),
    ])));

    this.startRooms();
    this.startVisits();
  }

  /** Show the rooms and connect the filter above them. */
  startRooms() {
    const kinds = [...new Set(this.data.rooms.map((room) => room.sharing))].sort((a, b) => a - b);
    for (const kind of kinds) {
      this.byId("filter-sharing").append(this.option(String(kind), PgPage.sharing(kind)));
    }
    this.byId("filter-rent").addEventListener("input", () => this.renderRooms());
    this.byId("filter-sharing").addEventListener("change", () => this.renderRooms());
    this.byId("room-filter").addEventListener("submit", (event) => event.preventDefault());
    this.renderRooms();
  }

  /** Show the rooms that fit the filter, through the function the assistant calls. */
  renderRooms() {
    const found = this.showRooms({
      maxRent: Number(this.byId("filter-rent").value) || undefined,
      sharing: Number(this.byId("filter-sharing").value) || undefined,
    });
    this.put("room-note", found.note || "");
    this.fill("room-list", found.rooms.map((room) => this.roomCard(room)));
  }

  /**
   * Make one room's card.
   *
   * :param room: a room from showRooms()
   * :return: the card
   */
  roomCard(room) {
    const full = room.bedsFree === 0;
    const button = this.make("button", full ? "Full right now" : "Visit this room");
    button.type = "button";
    button.disabled = full;
    button.setAttribute("aria-label", `${button.textContent}: ${room.name}`);
    button.addEventListener("click", () => {
      this.byId("visit-roomId").value = room.id;
      this.byId("visit-date").focus();
    });
    const badge = this.make("p", full ? "Full" : `${room.bedsFree} ${room.bedsFree === 1 ? "bed" : "beds"} free`);
    badge.className = full ? "badge full" : "badge";
    const rent = this.make("p", `${room.rentPerMonth} a month`);
    rent.className = "rent";
    const deposit = this.make("p", `${room.payOnMovingIn} on the day you move in, which is the first rent and a ${room.deposit} deposit.`);
    deposit.className = "note";
    const features = this.make("ul", "", room.features.map((feature) => this.make("li", feature)));
    features.className = "amenities";
    const card = this.make("article", "", [this.make("h3", room.name), badge, rent, deposit, features, button]);
    // There is a picture for one, two and three beds.
    card.className = `room beds-${Math.min(room.sharing, 3)}`;
    return card;
  }

  /** Fill in the visit form's choices and connect it. */
  startVisits() {
    for (const room of this.data.rooms) {
      if (room.bedsFree > 0) {
        this.byId("visit-roomId").append(this.option(room.id, `${room.name}, ${PgFacts.rupees(room.rentPerMonth)} a month`));
      }
    }
    for (const date of this.book.openDates()) {
      this.byId("visit-date").append(this.option(date, Calendar.format(date)));
    }
    for (const slot of this.data.visits.slots) {
      this.byId("visit-slot").append(this.option(slot, slot));
    }
    this.byId("visit-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.submitVisit();
    });
  }

  /** Send the form's values through requestVisit(), then move focus to the outcome. */
  submitVisit() {
    const request = {};
    for (const field of PgPage.FIELDS) {
      request[field] = this.byId(`visit-${field}`).value;
    }
    const result = this.requestVisit(request);
    if (!result.ok) {
      this.showErrors(result.errors);
      this.byId(`visit-${result.field}`).focus();
      return;
    }
    for (const field of PgPage.FIELDS) {
      this.byId(`visit-${field}`).value = "";
    }
    this.byId("visit-done").focus();
  }

  /**
   * Show the form's messages, and clear those of the fields that are fine.
   *
   * :param errors: a message by field name
   */
  showErrors(errors) {
    for (const field of PgPage.CHECKED) {
      const message = this.byId(`visit-${field}-error`);
      message.textContent = errors[field] || "";
      message.hidden = !errors[field];
      this.byId(`visit-${field}`).setAttribute("aria-invalid", String(Boolean(errors[field])));
    }
  }

  /**
   * Show a request in the confirmation box.
   *
   * :param result: what VisitBook.request() returned
   */
  renderVisit(result) {
    const { visit } = result;
    const details = this.make("dl", "", this.pairs({
      "Code": visit.code,
      "Room": `${visit.room}, ${visit.rentPerMonth} a month`,
      "When": `${visit.date}, ${visit.time}`,
      "Name": visit.name,
      "Mobile": visit.phone,
      "College": visit.college,
      "Note": visit.note,
    }));
    details.className = "summary";
    this.fill("visit-done", [this.make("h3", "Visit requested"), details, this.make("p", result.demoNote)]);
    this.byId("visit-done").hidden = false;
  }

  // ---- Small helpers ----

  /**
   * Name a kind of sharing.
   *
   * :param people: how many people share the room
   * :return: the words
   */
  static sharing(people) {
    return people === 1 ? "Single room" : `${people} people share`;
  }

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
