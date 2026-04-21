
// import { Command, END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
// import { AIMessage } from "@langchain/core/messages";
// import { StateAnnotation } from "./State";

// let interrupts: any[] = [];

// /** All Nodes */
// async function draft(state: typeof StateAnnotation.State) {
//     console.log("hello i am draft");
//     return { messages: [new AIMessage("this is a draft email")] };
// }

// async function sendEmail(state: typeof StateAnnotation.State) {
//     const approved = interrupt("Do you approve this action? (yes/no)");
//     console.log("approved:", approved);
//     if (approved?.toLowerCase() === "yes") {
//         return {
//             messages: [new AIMessage("✅ Email sent successfully")]
//         };
//     }
//     return {
//         messages: [new AIMessage("❌ Email sending cancelled")]
//     };
// }

// const graph = new StateGraph(StateAnnotation)
//     .addNode("draft", draft)
//     .addNode("sendEmail", sendEmail)
//     .addEdge(START, "draft")
//     .addEdge("draft", "sendEmail")
//     .addEdge("sendEmail", END);



// /** Compile */
// const app = graph.compile({ checkpointer: new MemorySaver() });
// const config = { configurable: { thread_id: "1" } };
// /**this is the main function */
// async function main() {
//     const readline = require('readline');
//     const rl = readline.createInterface({
//         input: process.stdin,
//         output: process.stdout
//     });

//     const askQuestion = (prompt: string): Promise<string> => {
//         return new Promise((resolve) => {
//             rl.question(prompt, (answer: string) => {
//                 resolve(answer);
//             });
//         });
//     };

//     while (true) {
//         const userInput = await askQuestion("You: ");

//         if (userInput.toLowerCase() === "bye") {
//             console.log("Goodbye!");
//             rl.close();
//             break;
//         }
//         let input;
//         if (interrupts.length > 0) {
//             // Resume flow
//             input = new Command({ resume: userInput });
//         }
//         else {
//             // New flow
//             input = {
//                 messages: [{ role: "user", content: userInput }]
//             };
//         }

//         const result = await app.invoke(input, config);
//         console.log("Result:", result);
//         if (result.__interrupt__) {
//             const intr = result.__interrupt__[0];

//             console.log("⚠️ INTERRUPT:", intr.value);

//             interrupts = [intr];
//         }
//         else {
//             interrupts = []; // clear interrupt

//             console.log(
//                 "Bot:",
//                 result.messages[result.messages.length - 1]?.content
//             );
//         }
//     }
// }
// main()

// import "./intex2.ts"
import "./index3.js"


