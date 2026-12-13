import { JSXElement } from "solid-js";

import { H2 } from "../common/Headers";

/** giraffetype: only the about section is kept. */
export function AboutPage(): JSXElement {
  return (
    <div class="content-grid grid gap-8">
      <section>
        <H2 fa={{ icon: "fa-info-circle" }} text="about" />
        <p>
          giraffetype is a modded version of{" "}
          <a
            href="https://github.com/monkeytypegame/monkeytype"
            target="_blank"
            rel="noopener"
          >
            Monkeytype
          </a>
          , the open source typing test made by Miodec. It keeps the original
          typing test and adds its own game modes on top, starting with boss
          fight, plus a green theme.
          <br />
          <br />
          It runs without a backend, so there are no accounts, leaderboards or
          notifications. It is not affiliated with or endorsed by Monkeytype,
          and it is released under the same GPL-3.0 license.
        </p>
      </section>
    </div>
  );
}
