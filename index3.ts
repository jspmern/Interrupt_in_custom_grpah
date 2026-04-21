/** intruppt in tool */

import { AIMessage } from "@langchain/core/messages";
import { StateAnnotation } from "./State";
import { tool } from "@langchain/core/tools";
import { Command, interrupt, MemorySaver, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ChatGroq } from "@langchain/groq";
const config = { configurable: { thread_id: "1" } };
     /** This is the email tool we can check here intrrupt */
     const emailTool=tool(async (parameters)=>{
     const response = interrupt({
      action: "send_email",
      mailTo: parameters.mailTo,
      subject: parameters.subject,
      body: parameters.body,
      message: "Approve sending this email?",
    });
    if (response?.toLowerCase().includes("yes")){
        return "email send successfully"
    }
    else{
        return "email sending cancelled"
    }
        
      }
     ,{
    name:"emailTool",
    description:"A tool to send emails",
    schema: z.object({
      mailTo: z.string().describe("The recipient of the email"),
      subject: z.string().describe("The subject of the email"),
      body: z.string().describe("The body of the email")
    })
    })
    const tools = [emailTool];
    const emailToolNode=new ToolNode(tools)
    const llm = new ChatGroq({
     model: "openai/gpt-oss-120b", // Use GPT-OSS model with 120B parameters
      temperature: 0, // Set to 0 for deterministic/consistent responses (no randomness)
  }).bindTools(tools);
  let interrupts: any = null;
 async  function agentHandler(state:typeof StateAnnotation.State){
       const result = await llm.invoke(state.messages);
  // Return the LLM's response wrapped in a messages array to maintain conversation history
       return { messages: [result] };
     }

      const graph = new StateGraph(StateAnnotation)
      .addNode("agent",agentHandler)
      .addNode("emailTool",emailToolNode)
      .addEdge("__start__","agent")
      .addEdge("agent","emailTool")
      .addEdge("emailTool","__end__")
        const app=graph.compile({checkpointer:new MemorySaver()})
       
    async function main(){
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
        while(true){
             const userInput = await askQuestion("You: ");

        if (userInput.toLowerCase() === "bye") {
            console.log("Goodbye!");
            rl.close();
            break;
        }
        let result;
        if(interrupts){
           result = await app.invoke(
                           new Command({ resume: userInput }),
                           config
                       );
           interrupts=null
        }
        else{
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
                    interrupts = result.__interrupt__[0];
                }
                else{
                    console.log("Bot:", result.messages?.at(-1)?.content);
                    interrupts=null
                }
        }
    }
    main()
