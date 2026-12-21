import OnboardingFlow, { OnboardingScreen } from "./Onboarding";

/**
 * The onboarding's cards on its Playground sheet (Dvija, 21 Dec): the whole flow to swipe through, then each screen on its own
 * loop, two to a row. Each is a phone-shaped screen centred on the card.
 */

function Phone({ children, width }: { children: React.ReactNode; width: string }) {
  return (
    <div style={{ display: "grid", placeItems: "center", padding: "8% 0", width: "100%", height: "100%", boxSizing: "border-box" }}>
      <div style={{ width, borderRadius: 28, overflow: "hidden", boxShadow: "0 10px 30px rgba(11, 12, 12, 0.16)" }}>{children}</div>
    </div>
  );
}

export function FlowCard() {
  return (
    <Phone width="min(375px, 62%)">
      <OnboardingFlow />
    </Phone>
  );
}

const screen = (i: number) =>
  function ScreenCard() {
    return (
      <Phone width="76%">
        <OnboardingScreen index={i} />
      </Phone>
    );
  };

export const ChatCard = screen(0);
export const EventsCard = screen(1);
export const ChallengesCard = screen(2);
export const DeckCard = screen(3);
