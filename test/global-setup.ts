// A non-UTC zone on purpose: the date helpers mix local and UTC fields, and
// UTC-only runs would hide bugs where the two disagree.
export default function setup() {
  process.env.TZ = "America/Toronto";
}
