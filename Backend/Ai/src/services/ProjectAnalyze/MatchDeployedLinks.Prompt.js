export function createMatchDeployedLinksPrompt(projectNames, deployedLinks) {
  return `
You are a resume project link matcher.

Match deployed website URLs with the correct project names.

Project names:
${JSON.stringify(projectNames)}

Available URLs:
${JSON.stringify(deployedLinks.map((link) => link.url))}

Rules:
- Match only when the URL clearly belongs to a project.
- Return only URLs supplied in the input.
- Never invent project names or URLs.
- Do not force a match when uncertain.
- Return an empty links array when no reliable match exists.
`;
}
