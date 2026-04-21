// import { Annotation, MessagesAnnotation } from "@langchain/langgraph";
// export const StateAnnotation = Annotation.Root({
//     ...MessagesAnnotation.spec,
//      //repeatCount: Annotation<number>,
// });

import { Annotation, MessagesAnnotation } from "@langchain/langgraph";

export const StateAnnotation = Annotation.Root({
    ...MessagesAnnotation.spec,
});