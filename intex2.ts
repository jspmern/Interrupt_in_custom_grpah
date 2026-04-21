/**with routing */
import { Command, interrupt, MemorySaver, StateGraph } from "@langchain/langgraph";
import { StateAnnotation } from "./State";

 let pendingInterrupt: any =null;
function emailHandler(state: typeof StateAnnotation.State) {
    console.log("intruppts",pendingInterrupt)
       const decision= interrupt("Do you want to send the email? (yes/no)");
        console.log("User decision:", decision);
      return new Command({
        goto: decision.toLowerCase().includes("yes")
            ? "approve"
            : "reject"
    }); 
}

function approveHandler(state: typeof StateAnnotation.State) {
    return {
        messages: [
            { role: "assistant", content: "✅ Email sent successfully." }
        ]
    };
}

function rejectHandler(state: typeof StateAnnotation.State) {
    return {
        messages: [
            { role: "assistant", content: "❌ Email sending cancelled." }
        ]
    };
}

const config = { configurable: { thread_id: "1" } };

const graph = new StateGraph(StateAnnotation)
    .addNode("email", emailHandler,{
        ends: ["approve", "reject"]
    })
    .addNode("approve", approveHandler)
    .addNode("reject", rejectHandler)
    .addEdge("__start__", "email")
    .addEdge("approve", "__end__")
    .addEdge("reject", "__end__");

const app = graph.compile({
    checkpointer: new MemorySaver()
});

async function main() {
    const readline = require("readline");

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const askQuestion = (prompt: string): Promise<string> => {
        return new Promise((resolve) => {
            rl.question(prompt, resolve);
        });
    };

    while (true) {
        const userInput = await askQuestion("You: ");

        if (userInput.toLowerCase() === "bye") {
            console.log("Goodbye!");
            rl.close();
            break;
        }

           let result;

        // 🔥 If interrupt is pending → RESUME
        if (pendingInterrupt) {
            result = await app.invoke(
                new Command({ resume: userInput }),
                config
            );
            pendingInterrupt = null;
        } 
        // 🔥 Normal flow
        else {
            result = await app.invoke(
                {
                    messages: [{ role: "user", content: userInput }]
                },
                config
            );
        }
        if(result.__interrupt__){
           const question = result.__interrupt__[0].value;
            console.log("Bot:", question);

            pendingInterrupt = result.__interrupt__[0];
        }
        else{
          console.log("Bot:", result.messages?.at(-1)?.content);
        }
        //console.log("Bot:", result.messages?.at(-1)?.content);
    }
}

main();