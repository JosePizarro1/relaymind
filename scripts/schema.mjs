import { validate } from "@forge/manifest";
const result = await validate();
if (result.errors?.length) {
  console.error(result.errors);
  process.exit(1);
}
console.log("Manifest passed local schema validation");
