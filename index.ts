import { END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { AIMessage } from "@langchain/core/messages";
import { StateAnnotation } from "./State";

/** All Nodes */
async function draft(state: typeof StateAnnotation.State) {
  console.log("hello i am draft");
  return {messages: [new AIMessage("this is a draft email")]};
}

async function sendEmail(state: typeof StateAnnotation.State) {
        const approved = interrupt("Do you approve this action?");
    console.log("hello i am sendEmail");
    /** before sending the email i want to intrrupt the graph */
  return {messages: [new AIMessage("email is sent successfully")]};
}

const graph = new StateGraph(StateAnnotation)
  .addNode("draft", draft)
  .addNode("sendEmail", sendEmail)
  .addEdge(START, "draft")
  .addEdge("draft", "sendEmail")
  .addEdge("sendEmail", END);

/** Compile */
const app = graph.compile({ checkpointer: new MemorySaver() });
const config = { configurable: { thread_id: "1" } };

/**this is the main function */
async function main(){
    const result = await app.invoke({
        messages: [
            {role: "user", content: "write an email to my boss about the project update"}
        ]
    },config);
    console.log(result);
}
main()