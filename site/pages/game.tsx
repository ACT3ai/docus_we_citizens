import type {ReactNode} from 'react';
import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

// wethecitizens.io/game/ — the front door to We The Citizens — The Game.
//
// The game itself is NOT on this site. It is a Godot web build served by the
// WtC web app at https://app.wethecitizens.io/game (repo ~/BGit/act3/we_citizens,
// code/game/). This site is GitHub Pages; it cannot host the app. So this page
// says what the game is and sends the player there with one button.
//
// Spec: ~/BGit/all/politics/citizens_we/game/pm/game.mdx §1, §18, §19.
// No login: /game plays signed out (§19.1).

const PLAY_URL = 'https://app.wethecitizens.io/game';

export default function GamePage(): ReactNode {
  return (
    <Layout
      title="The Game"
      description="We The Citizens — The Game: a free 2D strategy game about fixing US democracy by 2036. Drive your piece to political problems, put down fixes, grow the movement. Plays in your browser, no sign-in.">
      <Head>
        <link rel="canonical" href="https://wethecitizens.io/game" />
      </Head>
      <main className="container margin-vert--xl">
        <div className="row">
          <div className="col col--8 col--offset-2">
            <Heading as="h1">We The Citizens — The Game</Heading>
            <p style={{fontSize: '1.25rem'}}>
              Fix US democracy by 2036. Political problems land on the board;
              you drive to them and put down fixes.
            </p>
            <p>
              <a
                className="button button--primary button--lg"
                href={PLAY_URL}>
                Play now
              </a>
            </p>
            <p>
              Plays in your browser. No sign-in, nothing to install. A keyboard
              and mouse work best.
            </p>

            <Heading as="h2">How it plays</Heading>
            <ul>
              <li>
                Select your piece and click the ground: it drives there.
              </li>
              <li>
                Click a problem on the board, then fix it: advocate a new
                politician on a podcast, write a fix law, make a video, post a
                meme, or put a team member to work on it.
              </li>
              <li>
                Every action has a one-letter hotkey, shown in the right bar.
              </li>
              <li>
                The calendar runs month by month. Fix every problem before the
                end of 2036 to win.
              </li>
            </ul>

            <Heading as="h2">Grow the movement</Heading>
            <p>
              Your citizens grow through milestones: 900 thought leaders, then
              10,000, 100,000, a million, and finally ten million (3% of the
              country) who support We The Citizens and vote in primaries.
            </p>

            <p className="margin-top--lg">
              <em>
                This is an early build. The art, the map and the rules change
                often.
              </em>
            </p>
            <p>
              <a className="button button--secondary" href={PLAY_URL}>
                Play the game
              </a>
            </p>
          </div>
        </div>
      </main>
    </Layout>
  );
}
