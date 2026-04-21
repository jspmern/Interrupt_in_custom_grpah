# LangGraph Interrupt System - Complete Documentation

**Purpose:** This repository demonstrates interrupt/approval workflows using LangGraph, a framework for building stateful, long-running AI applications.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Core Concepts](#core-concepts)
3. [State Management (State.ts)](#state-management)
4. [Implementation 1: Basic Interrupt Pattern (intex2.ts)](#implementation-1-basic-interrupt-pattern)
5. [Implementation 2: Advanced Tool-Based Pattern (index3.ts)](#implementation-2-advanced-tool-based-pattern)
6. [Architecture Comparison](#architecture-comparison)
7. [Key Concepts Explained](#key-concepts-explained)
8. [Setup & Execution](#setup--execution)

---

## 🎯 Project Overview

This project explores **LangGraph's interrupt capability** - a powerful feature that allows you to:

- **Pause execution** at critical points in your workflow
- **Wait for human approval** before proceeding
- **Resume execution** with user input (yes/no/custom decisions)
- **Create approval workflows** for sensitive operations like email sending

### Real-World Use Case
Imagine an AI agent that can draft emails, but you need human approval before sending them. This project implements exactly that!

---

## 🧠 Core Concepts

### What is LangGraph?
LangGraph is a library for building **stateful, multi-step AI applications**. It's based on the concept of:
- **Nodes**: Individual processing steps (functions)
- **Edges**: Connections between nodes (defines flow)
- **State**: Shared data that flows through the graph
- **Checkpointer**: Saves execution state (allows resuming interrupted flows)

### What is an Interrupt?
An interrupt is a **pause point** where:
1. The graph stops execution
2. The system asks for human input/approval
3. Returns a special `__interrupt__` response
4. Can later be resumed with `Command({ resume: userInput })`

### Why Use Interrupts?
✅ **Human-in-the-loop**: AI doesn't do everything autonomously
✅ **Safety**: Critical operations require approval
✅ **Control**: Users can make informed decisions
✅ **Accountability**: Track who approved what

---

## 🗂️ State Management

### File: State.ts

```typescript
import { Annotation, MessagesAnnotation } from "@langchain/langgraph";

/**
 * StateAnnotation defines the structure of data that flows through the graph
 * 
 * This is the "currency" of our LangGraph - all nodes receive and return data
 * conforming to this shape.
 */
export const StateAnnotation = Annotation.Root({
    // MessagesAnnotation.spec provides:
    // - messages: Array of message objects (conversation history)
    // - Each message has: { role: "user"|"assistant", content: string }
    ...MessagesAnnotation.spec,
});
```

**What This Does:**
- Defines the **data contract** for the entire graph
- Includes message history by default (conversation context)
- Acts as a **TypeScript interface** for type safety
- All state changes must conform to this structure

**Data Flow Example:**
```
Initial State: { messages: [{ role: "user", content: "Send me an email" }] }
After Node 1:  { messages: [..., { role: "assistant", content: "..." }] }
After Node 2:  { messages: [..., { role: "assistant", content: "..." }] }
```

---

## 💻 Implementation 1: Basic Interrupt Pattern (intex2.ts)

### Overview

This is the **simplest interrupt pattern** showing the core concept.

**CONCEPT: Conditional routing based on user approval**

Flow:
```
START → email (interrupt) → [approve OR reject] → END
```

The graph asks a question and routes to different nodes based on the answer.

### Key Components

**NODE 1: emailHandler**
- Responsibility: Ask for approval before sending an email
- The `interrupt()` function stops graph execution
- Returns the value to the user
- Waits for resume with user's answer
- Then continues execution from this point
- `Command({ goto: ... })` routes to different nodes based on the condition

**NODE 2: approveHandler**
- Responsibility: Handle approved email sending
- Returns a message indicating success

**NODE 3: rejectHandler**
- Responsibility: Handle rejected email sending
- Returns a message indicating cancellation

### Main Execution Loop Logic

The loop demonstrates the complete interrupt/resume cycle:
1. User types something
2. Graph executes until it hits an `interrupt()`
3. Graph returns the interrupt question
4. User responds
5. Graph resumes from the interrupt point with user's answer
6. Graph finishes and returns final result

### Resume vs New Flow Detection

```typescript
if (pendingInterrupt) {
    // 🔵 RESUME MODE: Continue from where we left off
    result = await app.invoke(
        new Command({ resume: userInput }),
        config
    );
    pendingInterrupt = null;
} else {
    // 🟢 NEW FLOW: Start graph execution
    result = await app.invoke(
        { messages: [{ role: "user", content: userInput }] },
        config
    );
}
```

### Graph Structure

```
    ┌─────────────────┐
    │   __start__     │
    └────────┬────────┘
             │
             ↓
    ┌─────────────────┐
    │  email (ASK)    │ ← INTERRUPT HERE
    └────┬────────┬───┘
         │        │
    YES  │        │  NO
         ↓        ↓
   ┌──────────┐ ┌──────────┐
   │ approve  │ │  reject  │
   └────┬─────┘ └────┬─────┘
        │            │
        └──────┬─────┘
               ↓
       ┌───────────────┐
       │    __end__    │
       └───────────────┘
```

### Complete Code Example

```typescript
// Configuration for thread tracking
const config = { configurable: { thread_id: "1" } };

// Node 1: Ask for approval and route
function emailHandler(state: typeof StateAnnotation.State) {
    const decision = interrupt("Do you want to send the email? (yes/no)");
    return new Command({
        goto: decision.toLowerCase().includes("yes") ? "approve" : "reject"
    });
}

// Node 2: Handle approval
function approveHandler(state: typeof StateAnnotation.State) {
    return {
        messages: [{ role: "assistant", content: "✅ Email sent successfully." }]
    };
}

// Node 3: Handle rejection
function rejectHandler(state: typeof StateAnnotation.State) {
    return {
        messages: [{ role: "assistant", content: "❌ Email sending cancelled." }]
    };
}

// Build the graph
const graph = new StateGraph(StateAnnotation)
    .addNode("email", emailHandler, { ends: ["approve", "reject"] })
    .addNode("approve", approveHandler)
    .addNode("reject", rejectHandler)
    .addEdge("__start__", "email")
    .addEdge("approve", "__end__")
    .addEdge("reject", "__end__");

// Compile with memory
const app = graph.compile({ checkpointer: new MemorySaver() });

// Main execution loop
async function main() {
    let pendingInterrupt = null;
    
    while (true) {
        const userInput = await askQuestion("You: ");
        
        if (userInput.toLowerCase() === "bye") break;
        
        let result;
        if (pendingInterrupt) {
            result = await app.invoke(
                new Command({ resume: userInput }),
                config
            );
            pendingInterrupt = null;
        } else {
            result = await app.invoke(
                { messages: [{ role: "user", content: userInput }] },
                config
            );
        }
        
        if (result.__interrupt__) {
            console.log("Bot:", result.__interrupt__[0].value);
            pendingInterrupt = result.__interrupt__[0];
        } else {
            console.log("Bot:", result.messages?.at(-1)?.content);
        }
    }
}
```

### Key Takeaways

- ✅ **Simplest pattern**: Just ask a question and route accordingly
- ✅ **Conditional routing**: Different paths based on user approval
- ✅ **State tracking**: Uses `pendingInterrupt` to know if resuming
- ✅ **Thread ID**: Enables multi-user scenarios (each user = different thread)

---

## 🤖 Implementation 2: Advanced Tool-Based Pattern (index3.ts)

### Overview

This is the **advanced pattern** combining LLM tools with interrupts for a more autonomous AI agent.

**CONCEPT: AI Agent with Tool Calling + Interrupts**

Flow:
```
START → agent (LLM decides what to do) → emailTool (with interrupt) → END
```

The LLM is smarter here - it decides when/how to use the email tool, and the tool itself contains the interrupt for approval.

### Key Components

**TOOL DEFINITION: emailTool**

Tools are functions the LLM can choose to call. This tool encapsulates:
- What the tool does (send email)
- What parameters it needs (mailTo, subject, body)
- Type validation (Zod schemas)
- Interrupt point for approval

When LLM decides to use this tool:
1. LLM calls it with parameters
2. emailTool function executes
3. `interrupt()` pauses the graph
4. User approves/rejects
5. Tool returns the result

The `interrupt()` function returns rich context:
- What action is being taken
- Email details (recipient, subject, body)
- A clear message requesting approval
- This allows users to make informed decisions with all info at hand

The `schema` defines what parameters this tool accepts, telling the LLM what fields are required.

**TOOL NODE: emailToolNode**

Automatically handles tool execution by:
1. Taking LLM output (includes tool calls)
2. Executing the appropriate tool
3. Capturing results/errors
4. Returning tool results back to graph

**LLM SETUP:**

Create an AI model with tool-calling capability:
- `bindTools()` tells the LLM about available tools
- LLM learns when/how to use them via training
- LLM will structure output as tool calls when appropriate

**NODE 1: agentHandler**

Responsibility: Run the LLM, let it decide what to do

Process:
1. LLM receives message history (conversation context)
2. LLM reads the user's request
3. LLM decides: Should I use emailTool? What parameters?
4. LLM outputs a message with tool call embedded
5. Return the LLM's response

### Main Execution Loop Logic

Similar structure to intex2.ts, but with LLM intelligence:
1. User types request (e.g., "Send John an email about the meeting")
2. LLM receives message
3. LLM decides whether/how to use emailTool
4. If emailTool is used, it hits the interrupt
5. User approves/rejects
6. Tool returns result
7. LLM responds to user

### Graph Structure

```
    ┌──────────────────┐
    │   __start__      │
    └────────┬─────────┘
             │
             ↓
    ┌──────────────────────────────────┐
    │ agent (LLM decides what to do)   │
    │ → Might decide to use emailTool  │
    └────────┬─────────────────────────┘
             │
             ↓
    ┌──────────────────────────────────┐
    │ emailTool (or other tools)       │
    │ → Contains interrupt() for       │
    │   approval before actually doing │
    │   the action                     │
    └────────┬─────────────────────────┘
             │
             ↓
    ┌──────────────────┐
    │    __end__       │
    └──────────────────┘
```

### Complete Code Example

```typescript
import { tool } from "@langchain/core/tools";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";

// Define the email tool
const emailTool = tool(
    async (parameters) => {
        const response = interrupt({
            action: "send_email",
            mailTo: parameters.mailTo,
            subject: parameters.subject,
            body: parameters.body,
            message: "Approve sending this email?"
        });

        if (response?.toLowerCase().includes("yes")) {
            return "email send successfully";
        } else {
            return "email sending cancelled";
        }
    },
    {
        name: "emailTool",
        description: "A tool to send emails",
        schema: z.object({
            mailTo: z.string().describe("The recipient of the email"),
            subject: z.string().describe("The subject of the email"),
            body: z.string().describe("The body of the email")
        })
    }
);

const tools = [emailTool];
const emailToolNode = new ToolNode(tools);

// Create LLM with tools
const llm = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature: 0,
}).bindTools(tools);

// Agent handler node
async function agentHandler(state: typeof StateAnnotation.State) {
    const result = await llm.invoke(state.messages);
    return { messages: [result] };
}

// Build graph
const graph = new StateGraph(StateAnnotation)
    .addNode("agent", agentHandler)
    .addNode("emailTool", emailToolNode)
    .addEdge("__start__", "agent")
    .addEdge("agent", "emailTool")
    .addEdge("emailTool", "__end__");

const app = graph.compile({ checkpointer: new MemorySaver() });

// Main execution loop (similar to intex2.ts)
async function main() {
    let interrupts = null;
    
    while (true) {
        const userInput = await askQuestion("You: ");
        
        if (userInput.toLowerCase() === "bye") break;
        
        let result;
        if (interrupts) {
            result = await app.invoke(
                new Command({ resume: userInput }),
                config
            );
            interrupts = null;
        } else {
            result = await app.invoke(
                { messages: [{ role: "user", content: userInput }] },
                config
            );
        }
        
        if (result.__interrupt__) {
            const question = result.__interrupt__[0].value;
            console.log("Bot:", question);
            interrupts = result.__interrupt__[0];
        } else {
            console.log("Bot:", result.messages?.at(-1)?.content);
            interrupts = null;
        }
    }
}
```

### Key Differences: intex2.ts vs index3.ts

| Aspect | intex2.ts | index3.ts |
|--------|-----------|----------|
| **Decision Maker** | Hardcoded nodes | LLM (AI decides) |
| **Interrupt Location** | Explicit node | Inside tool |
| **User Requests** | Must ask explicitly | Natural language ("Send an email...") |
| **Flexibility** | Fixed workflow | LLM can adapt responses |
| **Complexity** | Simpler, easier to understand | More powerful, more realistic |
| **Real-World Use** | Basic approval workflows | Production AI agents |

---

## 🏗️ Architecture Comparison

### Full System Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                    BOTH IMPLEMENTATIONS                        │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │ StateAnnotation (Shared Data Structure)                │  │
│  │ - messages: Array of conversation history              │  │
│  │ - All nodes work with this structure                   │  │
│  └──────────────────────┬──────────────────────────────────┘  │
│                         │                                      │
│       ┌─────────────────┴─────────────────┐                   │
│       │                                   │                   │
│  ┌────▼────────────────────┐  ┌──────────▼──────────────────┐  │
│  │  intex2.ts (SIMPLE)     │  │  index3.ts (ADVANCED)      │  │
│  ├────────────────────────┤  ├────────────────────────────┤  │
│  │                         │  │                            │  │
│  │ Nodes:                 │  │ Nodes:                     │  │
│  │ - emailHandler (ask)   │  │ - agentHandler (LLM)       │  │
│  │ - approveHandler       │  │ - emailToolNode (tools)    │  │
│  │ - rejectHandler        │  │                            │  │
│  │                         │  │ Tools:                     │  │
│  │ Pattern:                │  │ - emailTool (with interrupt)│ │
│  │ Explicit routing        │  │                            │  │
│  │ User → Ask → Route      │  │ Pattern:                   │  │
│  │                         │  │ LLM-based routing          │  │
│  │                         │  │ User → LLM → Tool → Route  │  │
│  └────────────────────────┘  └────────────────────────────┘  │
│                                                                 │
│  Both use:                                                      │
│  - MemorySaver: Persists state between interrupts             │  │
│  - interrupt(): Pauses execution, waits for user input        │  │
│  - Command: Routes flows or resumes from interrupts           │  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

---

## 📚 Key Concepts Explained

### 1. Interrupt Pattern

An mechanism to pause graph execution and ask for user input.

**When to use:**
- ✅ Human approval needed before action
- ✅ Need user input to decide next step
- ✅ Sensitive operations that need verification
- ✅ Multi-step workflows with human oversight

### 2. State and State Annotations

The "contract" defining what data flows through the graph.

**Why important:**
- ✅ Type safety (TypeScript knows what fields are available)
- ✅ Consistency (all nodes share same data structure)
- ✅ Documentation (clear what data flows through graph)
- ✅ Validation (state changes are validated)

### 3. Nodes and Edges

**Nodes:** Functions that do the work
**Edges:** Connections between nodes
**Flow control:** Using `Command` for conditional routing

### 4. Tools in LangGraph

Functions the LLM can choose to call. Includes:
- Tool definition with name and description
- Schema validation (Zod)
- Implementation logic
- Tool nodes that execute and manage results

### 5. Checkpointer (Memory)

Saves graph execution state so you can resume later.

**Why needed:**
- ✅ Resume from interrupts
- ✅ Multi-turn conversations
- ✅ Audit trail (can see what happened)
- ✅ Pause and come back later

### 6. The Resume Pattern

**Normal flow:** User input → Graph executes → Returns result

**Interrupted flow:**
```
1. User input → Graph runs → Hits interrupt → Returns with __interrupt__
2. User reads question and responds
3. Command({ resume: userResponse }) → Graph continues from interrupt point
```

---

## 🚀 Setup & Execution

### Prerequisites

```bash
# Install Node.js/Bun (we're using Bun in this project)
bun --version

# Required packages (should be in package.json)
bun install
```

### Running the Examples

**Run intex2.ts (Simple routing pattern):**
```bash
bun run intex2.ts
```

**Run index3.ts (LLM agent with tools):**
```bash
bun run index3.ts
```

### Example Interactions

#### intex2.ts Example:
```
You: Send an email
Bot: Do you want to send the email? (yes/no)
You: yes
Bot: ✅ Email sent successfully.

You: Send an email
Bot: Do you want to send the email? (yes/no)
You: no
Bot: ❌ Email sending cancelled.

You: bye
Goodbye!
```

#### index3.ts Example:
```
You: Send John an email about the project status
Bot: {
  action: "send_email",
  mailTo: "john@example.com",
  subject: "Project Status",
  body: "...",
  message: "Approve sending this email?"
}
You: yes
Bot: Email sent successfully. John has been notified about the project status.

You: bye
Goodbye!
```

---

## 💡 Common Patterns

### Pattern 1: Simple Approval
Best for simple yes/no decisions. Used in intex2.ts.

### Pattern 2: Data Collection with Approval
Best for complex actions with context. Used in index3.ts.

### Pattern 3: Multi-Step with Multiple Interrupts
Best for complex workflows with multiple checkpoints.

---

## 🎓 Learning Outcomes

After studying this codebase, you understand:

1. ✅ **LangGraph fundamentals**: Nodes, edges, state, and execution
2. ✅ **Interrupt pattern**: Pausing execution for user input
3. ✅ **Resume mechanics**: Continuing from interrupts with user responses
4. ✅ **Tool calling**: Making LLMs aware of available functions
5. ✅ **State management**: Passing data through graph execution
6. ✅ **Two distinct approaches**:
   - Explicit routing (intex2.ts): Clear, simple, limited
   - LLM-based (index3.ts): Flexible, powerful, realistic

---

## 📝 Notes & Tips

### Debugging Tips
1. Add `console.log()` statements in nodes to trace execution
2. Check if `__interrupt__` exists to understand graph behavior
3. Use `config` with unique thread_ids for different users
4. Print the full `result` object to see available fields

### Common Issues

**Issue: "Interrupt not working"**
- Solution: Make sure you're checking `result.__interrupt__` before displaying

**Issue: "Graph never resuming after interrupt"**
- Solution: Check that `pendingInterrupt` is being stored correctly

**Issue: "State not updating between nodes"**
- Solution: Ensure each node returns the correct StateAnnotation structure

---

## 🔗 File References

- State.ts - Shared state definition
- intex2.ts - Simple interrupt with routing
- index3.ts - Advanced LLM + tool + interrupt pattern
- package.json - Dependencies
- README.md - This file

---

## 📖 Further Reading

**LangGraph Concepts:**
- Graphs: Directed acyclic graphs (DAGs) for AI workflows
- Interrupts: Pausing and resuming execution
- Tools: Functions for LLMs to call
- State: Shared data structure for all nodes

**Use Cases:**
- AI agents with human oversight
- Approval workflows for sensitive actions
- Multi-turn conversations with state
- Complex task orchestration
- Production AI systems

---

**Last Updated:** April 21, 2026
**Version:** 1.0
**Status:** Complete with flow diagrams and detailed explanations
