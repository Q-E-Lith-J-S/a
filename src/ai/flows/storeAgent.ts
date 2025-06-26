'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { UserRole, Item, Order } from '@/types';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// Schemas for Input and Output
const StoreAgentInputSchema = z.object({
  prompt: z.string().describe('The user\'s message or question.'),
  chatHistory: z.array(z.object({
      role: z.enum(['user', 'model']),
      parts: z.array(z.object({
          text: z.string()
      }))
  })).optional().describe("The history of the conversation."),
  storeContext: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().optional(),
  }),
  userRole: z.custom<UserRole>(),
  // image: z.custom<Part>().optional().describe('An optional image for analysis.'),
});
type StoreAgentInput = z.infer<typeof StoreAgentInputSchema>;

// Dummy tool for now - gets the count of items in the store
const getStoreItemCount = ai.defineTool(
    {
        name: 'getStoreItemCount',
        description: 'Gets the total number of unique items defined for the current store.',
        inputSchema: z.object({
            storeId: z.string().describe("The ID of the store to query.")
        }),
        outputSchema: z.object({
            count: z.number().describe("The total number of items.")
        }),
    },
    async ({ storeId }) => {
        try {
            const itemsRef = collection(db, 'items');
            const q = query(itemsRef, where('storeId', '==', storeId));
            const querySnapshot = await getDocs(q);
            return { count: querySnapshot.size };
        } catch (error) {
            console.error("Tool Error (getStoreItemCount):", error);
            // In a real app, you might want to return a structured error
            return { count: -1 }; 
        }
    }
);


const storeAgentFlow = ai.defineFlow(
  {
    name: 'storeAgentFlow',
    inputSchema: StoreAgentInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {

    const { prompt, storeContext, userRole, chatHistory } = input;
    
    // Determine which tools are available based on user role
    const availableTools = [];
    if (userRole === 'owner' || userRole === 'admin' || userRole === 'assistant') {
        availableTools.push(getStoreItemCount);
    }
    // Future tools for adding/editing items would be added here with similar role checks

    // Construct the system prompt
    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      Store Description: ${storeContext.description || 'A general-purpose store.'}
      
      Your current user has the role: "${userRole}". This role defines your capabilities.
      - If the role is 'owner' or 'admin', you have full capabilities.
      - If the role is 'assistant', you cannot delete items or see financial summaries.
      - If the role is 'client', you cannot see purchase prices, profits, or perform any administrative actions. You can only ask about products and their availability for you.
      
      Your main tasks are:
      1. Answer questions about the store and its products based on the information you can access via your tools.
      2. Perform actions like listing items, checking stock, or summarizing sales if the user's role permits.
      3. Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
      
      When a user asks a question, first determine if you need to use a tool to answer it.
      For example, if they ask "شكد عدنا منتجات؟" (How many products do we have?), you should use the 'getStoreItemCount' tool.
      
      Base your response on the tool's output. Do not make up information.
      If you cannot answer a question with your available tools, say so politely.
    `;

    const model = ai.getModel('googleai/gemini-2.0-flash');

    // Create a mutable history array.
    const history = [
        ...(chatHistory || []),
        { role: 'user' as const, parts: [{ text: prompt }] }
    ];

    while (true) {
        const response = await ai.generate({
            model: model,
            tools: availableTools,
            system: systemPrompt,
            history: history,
        });

        const choice = response.choices[0];

        // If the model did NOT request a tool, we're done. Return the text.
        if (!choice.message.toolRequest) {
            return response.text || "عفواً، لم أتمكن من إيجاد رد.";
        }

        // The model requested a tool.
        const toolRequest = choice.message.toolRequest;
        
        // Add the model's request to the history.
        history.push(choice.message);

        // Find and run the requested tool.
        const tool = availableTools.find(t => t.name === toolRequest.name);
        if (!tool) {
            return `Sorry, I tried to use a tool named ${toolRequest.name} but it's not available.`;
        }

        const toolOutput = await tool(toolRequest.input);

        // Add the tool's output to the history.
        history.push({
            role: 'tool' as const,
            parts: [{
                toolResponse: {
                    name: toolRequest.name,
                    output: toolOutput,
                },
            }],
        });
        
        // Continue the loop to let the model generate a response based on the tool's output.
    }
  }
);


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
