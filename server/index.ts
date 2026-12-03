import { createPartyServer } from "./service.ts";
const { server } = createPartyServer();
server.listen(Number(process.env.PORT || 3031), "0.0.0.0");
