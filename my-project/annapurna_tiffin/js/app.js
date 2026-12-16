import { TiffinData } from "./tiffin-data.js";
import { TiffinPage } from "./tiffin-page.js";
import { TrialBook } from "./trial-book.js";

/**
 * Starts the page. index.html loads this module.
 *
 * App.page is the one running page. The assistant's actions and its confirmation dialog
 * import it from here, so they share the page's data and trial requests.
 */
export class App {
  /** The running page, set when this module loads. */
  static page = null;

  /**
   * Load the service's data and show it.
   *
   * :param doc: the page's document
   * :return: the running page
   * :raises Error: when tiffin-data.json cannot be used, after saying so on the page
   */
  static async start(doc) {
    try {
      const data = await TiffinData.load();
      const page = new TiffinPage(doc, data, new TrialBook(data));
      page.start();
      return page;
    } catch (error) {
      const message = doc.getElementById("load-error");
      message.textContent = `This page could not load its details. ${error.message}`;
      message.hidden = false;
      throw error;
    }
  }
}

// Modules that import App wait for this, so they never see a page without its data.
App.page = await App.start(document);
