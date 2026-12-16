import { Directory } from "./hub.js";
import { HubPage } from "./hub-page.js";

/**
 * Starts the page. App.page is the one running page; the assistant's actions import it.
 */
export class App {
  /** The running page, set when this module loads. */
  static page = null;

  /**
   * Load the directory and show it.
   *
   * :param doc: the page's document
   * :return: the running page
   * :raises Error: when directory.json cannot be used, after saying so on the page
   */
  static async start(doc) {
    try {
      const page = new HubPage(doc, await Directory.load());
      page.start();
      return page;
    } catch (error) {
      const message = doc.getElementById("load-error");
      message.textContent = `This page could not load its providers. ${error.message}`;
      message.hidden = false;
      throw error;
    }
  }
}

App.page = await App.start(document);
