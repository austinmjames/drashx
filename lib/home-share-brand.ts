// Home artwork may change without invalidating existing public identity cards.
export const homeShareVersion = "6";
export const homeShareHeadlineLines = ["Turn the notes in your", "margins into a book"] as const;
export const homeShareHeading = homeShareHeadlineLines.join(" ");
export const homeShareSubheading = "Write. Collaborate. Print.";
export const homeShareAlt = `${homeShareHeading}. ${homeShareSubheading}`;
export const homeShareImage = `/share/home-v${homeShareVersion}.png`;
export const homeTitle = "DrashX | Turn Scripture Notes into Books";
export const homeDescription = "Write commentary verse by verse, collaborate with others, and prepare your book for print. Explore the sample book without an account.";
