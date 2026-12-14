// Logos for the hosts and version-control tools nyct names, drawn here in Phosphor's duotone manner: the 256 grid,
// a 16-wide round stroke, and one 0.2 fill as the second tone. They are nyct's own drawings, not the vendors' marks.
// kit.mjs merges them into the sprite next to phosphor-data.json, so ic("logo-github") works like any other icon.
const S = 'fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"';
const T = 'fill="currentColor" opacity="0.2"';
const D = 'fill="currentColor"';

export const LOGOS = {
  // a cat's head with pointed ears over a neck, its tail curling off to the left
  "logo-github": `<g transform="translate(12 0)">
<path ${T} d="M68 116c0-18 4-30 12-40l-6-40l38 18q16-4 32 0l38-18l-6 40c8 10 12 22 12 40c0 30-26 48-60 48s-60-18-60-48Z"/>
<path ${S} d="M68 116c0-18 4-30 12-40l-6-40l38 18q16-4 32 0l38-18l-6 40c8 10 12 22 12 40c0 30-26 48-60 48s-60-18-60-48Z"/>
<path ${S} d="M112 164q-4 6-4 22v38M144 164q4 6 4 22v38M108 200H88a24 24 0 0 1-24-24a24 24 0 0 0-24-24"/></g>`,

  // a bucket, wide at the rim, with the cut-out lozenge low in its face
  "logo-bitbucket": `<path ${T} d="M36 52H220L194 212H62Z"/>
<path ${S} d="M36 52H220L194 212H62Z"/>
<path ${S} d="M96 120H160L150 168H106Z"/>`,

  // a fox's face in facets: two ears, two cheeks, the muzzle as the darker middle
  "logo-gitlab": `<path ${T} d="M92 124H164L128 216Z"/>
<path ${S} d="M128 216L36 148L64 40L92 124H164L192 40L220 148Z"/>
<path ${S} d="M36 148L92 124L128 216L164 124L220 148"/>`,

  // a cup of tea with two wisps of steam and a git branch drawn on its side
  "logo-gitea": `<g transform="translate(-8 8)">
<path ${T} d="M48 96H192V148a52 52 0 0 1-52 52H100a52 52 0 0 1-52-52Z"/>
<path ${S} d="M48 96H192V148a52 52 0 0 1-52 52H100a52 52 0 0 1-52-52Z"/>
<path ${S} d="M192 112H212a20 20 0 0 1 0 40H190M104 32c-12 14 12 22 0 36M140 32c-12 14 12 22 0 36"/>
<path ${S} d="M100 124V172M144 124q0 32-44 36"/>
<circle ${D} cx="100" cy="124" r="10"/><circle ${D} cx="100" cy="172" r="10"/><circle ${D} cx="144" cy="124" r="10"/></g>`,

  // a bead of mercury with its shine, two small beads rolling off it
  "logo-mercurial": `<path ${T} d="M108 32C108 32 44 100 44 148a64 64 0 0 0 128 0C172 100 108 32 108 32Z"/>
<path ${S} d="M108 32C108 32 44 100 44 148a64 64 0 0 0 128 0C172 100 108 32 108 32Z"/>
<path ${S} d="M76 152a32 32 0 0 0 32 32"/>
<circle ${D} cx="204" cy="196" r="18"/><circle ${D} cx="204" cy="140" r="10"/>`,

  // a sprout: one stem, a big leaf and a small one, over a line of soil
  "logo-sapling": `<path ${T} d="M128 120C128 76 156 52 208 52C208 100 180 124 128 124Z"/>
<path ${T} d="M128 156C128 124 108 104 64 104C64 140 88 160 128 160Z"/>
<path ${S} d="M128 120C128 76 156 52 208 52C208 100 180 124 128 124ZM128 156C128 124 108 104 64 104C64 140 88 160 128 160ZM128 116V216M80 216H176"/>`,

  // Apache Subversion: a coin with an S running through it, its two ends turned into the arrows of a round trip
  "logo-subversion": `<circle ${T} cx="128" cy="128" r="96"/><circle ${S} cx="128" cy="128" r="96"/>
<path ${S} d="M164 92c-8-12-20-16-36-16c-22 0-36 12-36 28c0 32 72 16 72 48c0 16-14 28-36 28c-16 0-28-4-36-16"/>
<path ${S} d="M164 68v24h-24M92 188v-24h24"/>`,

  // a mountain with its sunlit face shaded: one peak, one ridge
  "logo-codeberg": `<path ${T} d="M128 44L148 212H224Z"/>
<path ${S} d="M128 44L224 212H32Z"/>
<path ${S} d="M128 44L148 212"/>`,

  // an A whose crossbar is a commit line between two points
  "logo-azure-repos": `<path ${T} d="M114 44H142L190 160H66Z"/>
<path ${S} d="M44 212L114 44H142L212 212"/>
<path ${S} d="M90 160H166"/>
<circle ${D} cx="90" cy="160" r="14"/><circle ${D} cx="166" cy="160" r="14"/>`,

  // a commit on its line, a smile-shaped arrow underneath
  "logo-aws-codecommit": `<circle ${T} cx="128" cy="104" r="36"/><circle ${S} cx="128" cy="104" r="36"/>
<path ${S} d="M32 104H92M164 104H224M56 176q72 40 144 0M172 170L200 176L190 202"/>`,

  // a diamond holding a flame
  "logo-sourceforge": `<path ${S} d="M128 32L224 128L128 224L32 128Z"/>
<path ${T} d="M128 180c-22 0-36-14-36-36c0-24 20-34 24-58c16 12 22 28 18 46c8-4 14-12 14-22c12 12 16 24 16 34c0 22-14 36-36 36Z"/>
<path ${S} d="M128 180c-22 0-36-14-36-36c0-24 20-34 24-58c16 12 22 28 18 46c8-4 14-12 14-22c12 12 16 24 16 34c0 22-14 36-36 36Z"/>`,

  // a hexagonal shield with an R on it
  "logo-rhodecode": `<path ${T} d="M128 28L214 78V178L128 228L42 178V78Z"/>
<path ${S} d="M128 28L214 78V178L128 228L42 178V78Z"/>
<path ${S} d="M104 176V80H140a26 26 0 0 1 0 52H104M136 132L160 176"/>`,
};

export const LOGO_NAMES = {
  "logo-github": "GitHub", "logo-bitbucket": "Bitbucket", "logo-gitlab": "GitLab", "logo-gitea": "Gitea",
  "logo-mercurial": "Mercurial", "logo-sapling": "Sapling", "logo-subversion": "Apache Subversion",
  "logo-codeberg": "Codeberg", "logo-azure-repos": "Azure Repos", "logo-aws-codecommit": "AWS CodeCommit",
  "logo-sourceforge": "SourceForge", "logo-rhodecode": "RhodeCode",
};
