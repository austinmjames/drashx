// Shared profile card (#652) with synthetic people. Not part of the app.
import { createRoot } from "react-dom/client";
import { IdentityCardProvider, IdentityCardTrigger } from "../../app/components/identity-card-provider";

createRoot(document.getElementById("root")!).render(<IdentityCardProvider enabled>
  <main className="p-4"><IdentityCardTrigger username="fixture-person">Fixture person</IdentityCardTrigger></main>
</IdentityCardProvider>);
