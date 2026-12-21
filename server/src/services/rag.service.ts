import { searchRelevantChunks } from "./vector-search.service.js";
import { generateAnswer, NO_ANSWER_REPLY } from "./answer-generation.service.js";

interface ChatTurn {
    question: string;
    answer: string;
}

interface AskQuestionInput {
    question: string;
    tenantId: string;
    history?: ChatTurn[];
    companyName?: string;
}

export const askQuestion = async ({
    question,
    tenantId,
    history = [],
    companyName,
}: AskQuestionInput) => {
    // 1. For search, add the previous question so follow-ups like
    //    "what about sale items?" still find the return-policy chunks
    const previousQuestion = history[history.length - 1]?.question;
    const searchText = previousQuestion
        ? `${previousQuestion}\n${question}`
        : question;

    const chunks = await searchRelevantChunks({
        question: searchText,
        tenantId,
    });

    // 2. Nothing relevant found
    if (chunks.length === 0) {
        return {
            answer: NO_ANSWER_REPLY,
            sources: [],
            answered: false,
        };
    }

    // 3. Combine retrieved text into context
    const context = chunks
        .map((chunk, index) => `Source ${index + 1}:\n${chunk.text}`)
        .join("\n\n");

    // 4. Generate answer with the conversation history
    const answer = await generateAnswer({
        question,
        context,
        history,
        companyName,
    });

    // The search found chunks, but they may still not contain the answer.
    // The prompt makes the model reply with NO_ANSWER_REPLY in that case,
    // so we can still mark it as unanswered (it then shows in the Unanswered tab).
    const answered = !answer.includes(NO_ANSWER_REPLY);

    return {
        answer,
        answered,
        sources: chunks.map((chunk) => ({
            documentId: chunk.documentId,
            chunkIndex: chunk.chunkIndex,
            score: chunk.score,
        })),
    };
};