// These verified Anna University constituent college slugs encode the campus,
// whereas University.city names the parent institution. Do not infer a city
// from an arbitrary programme title or apply the override to other universities.
// Source: https://www.annauniv.edu/constituent_colleges.php
const ANNA_CONSTITUENT_CITIES = new Map([
  ["arn", "Arni"],
  ["ary", "Ariyalur"],
  ["bit", "Tiruchirappalli"],
  ["cbe", "Coimbatore"],
  ["dgl", "Dindigul"],
  ["kpm", "Kancheepuram"],
  ["mdu", "Madurai"],
  ["ngl", "Nagercoil"],
  ["pkt", "Pattukkottai"],
  ["prt", "Panruti"],
  ["rmd", "Ramanathapuram"],
  ["tkv", "Thirukkuvalai"],
  ["tut", "Thoothukudi"],
  ["tvl", "Tirunelveli"],
  ["tvm", "Tindivanam"],
  ["vpm", "Villupuram"],
]);

export function programCampusCity(universitySlug: string, programSlug: string): string | undefined {
  if (universitySlug !== "anna-university") return undefined;
  const campusCode = /^anna-university-([a-z]+)-/.exec(programSlug)?.[1];
  return campusCode ? ANNA_CONSTITUENT_CITIES.get(campusCode) : undefined;
}
