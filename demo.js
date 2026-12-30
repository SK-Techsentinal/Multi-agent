// Demo mode: prewritten replies, so the interface can be tried with no API key
// and no model calls. Every reply is shown with a "Sample reply" label.
const LEGAL_NOTE = "\n\n*General information, not legal advice. Check your own case with a qualified attorney.*";
const SECURITY_NOTE = "\n\n*Only test systems you own or have written permission to test.*";

const SAMPLES = {
  "Deploy to Render": `## Deploying a Node.js service to Render
1. Push the project to GitHub.
2. In Render, create a **Web Service** and connect the repository.
3. Set the build and start commands:
\`\`\`bash
npm install && npm run build   # build command
npm start                      # start command
\`\`\`
4. Add secrets under **Environment**, never in the code.
5. Listen on the port Render gives you:
\`\`\`js
app.listen(process.env.PORT || 3000, "0.0.0.0");
\`\`\``,

  "NestJS auth guard": `A guard decides whether a request may reach a route:
\`\`\`ts
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const [type, token] = req.headers.authorization?.split(" ") ?? [];
    if (type !== "Bearer" || !token) throw new UnauthorizedException();
    try {
      req.user = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}
\`\`\`
Apply it with \`@UseGuards(AuthGuard)\` on a controller or route.`,

  "Docker multi-stage build": `Build in one stage and ship only what you need:
\`\`\`dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
\`\`\`
The final image leaves out build tools and development packages.`,

  "Unfair dismissal claim": `## Referring an unfair dismissal dispute
1. Refer it to the **CCMA** (or your bargaining council) within **30 days** of the dismissal. Late referrals need condonation.
2. Complete **LRA Form 7.11** and send a copy to the employer, keeping proof.
3. Attend **conciliation**.
4. If unresolved, request **arbitration** within **90 days** of the certificate of non-resolution.
Keep your contract, payslips, notices and any hearing records.${LEGAL_NOTE}`,

  "CCMA conciliation": `**Conciliation** is the first step: a commissioner helps both sides reach a settlement.
- It is informal and confidential, and the commissioner does not decide who is right.
- Legal representation is generally not allowed at this stage.
- A settlement is put in writing and binds both parties.
- If there is no agreement, a **certificate of non-resolution** is issued and the matter can go to arbitration or the Labour Court, depending on the dispute.${LEGAL_NOTE}`,

  "Retrenchment checklist": `## Section 189 (LRA) checklist
- Written notice inviting consultation, with reasons and the alternatives considered
- Numbers affected, proposed selection criteria and timing
- Meaningful consultation before any decision is final
- Fair and objective selection criteria
- Severance of at least **one week's pay per completed year** of continuous service
- Notice pay, outstanding leave pay and a certificate of service
Larger employers with bigger retrenchments also fall under **section 189A**.${LEGAL_NOTE}`,

  "LinkedIn viral hook formula": `**Result + time frame + tension**
- "I rebuilt my portfolio in a weekend. One change mattered most."
- "3 months of learning security taught me one uncomfortable thing."
Keep the first line short, leave the answer for the second, and only promise what the post delivers. No formula guarantees reach.`,

  "Content calendar template": `## A simple week
- **Monday:** one practical tip
- **Wednesday:** a short build or lesson from your own work
- **Friday:** a question that invites replies
Plan two weeks ahead, batch the writing, and review what got saves and comments before planning the next round.`,

  "Fintech hashtag ideas": `Ideas to test, not a list of what is trending now:
\`#Fintech\` \`#DigitalPayments\` \`#OpenBanking\` \`#FinancialInclusion\` \`#SouthAfricanTech\`
Use three to five per post and keep the ones that bring the right readers.`,

  "nmap full scan flags": `Against a lab machine you control:
\`\`\`bash
# all TCP ports, service versions, default scripts
sudo nmap -sS -sV -sC -p- -T4 -oN scan.txt 192.168.56.101
\`\`\`
- \`-p-\` checks all 65 535 ports
- \`-sV\` identifies service versions
- \`-oN\` saves the results for your report${SECURITY_NOTE}`,

  "Burp Suite intercept setup": `1. In Burp, confirm the proxy listener is on \`127.0.0.1:8080\`.
2. Use Burp's built-in browser, which is already set up. For another browser, point its proxy at that address and install Burp's CA certificate.
3. Turn **Intercept** on, load your test site, then forward or edit each request.
4. Set a **target scope** so you only capture what you are allowed to test.${SECURITY_NOTE}`,

  "WiFi deauth test": `A deauthentication test checks whether a network's clients can be knocked offline by forged management frames. It disrupts real users, so agree the scope and time window in writing first.

**What to check and fix**
- Is **Protected Management Frames (802.11w)** required? It blocks forged deauthentication.
- Use **WPA3** where devices support it; it requires PMF.
- Alert on bursts of deauthentication frames.${SECURITY_NOTE}`,
};

export const FALLBACK =
  "This demo only has prewritten answers for the suggested prompts. Clear the chat to see them again.";

export function sampleReply(prompt) {
  return Object.hasOwn(SAMPLES, prompt) ? SAMPLES[prompt] : FALLBACK;
}
