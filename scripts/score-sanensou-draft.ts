import { sanensouDraftIssues } from "../src/lib/sanensouPolicy";

const input = JSON.parse(process.argv[2] || "{}");
process.stdout.write(JSON.stringify(sanensouDraftIssues(input)));
