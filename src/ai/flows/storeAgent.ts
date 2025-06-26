'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/googleai';
import { z } from 'genkit';
import type { UserRole, Item, Order } from '@/types';
import { collection, getDocs, query, where, limit, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';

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
});
export type StoreAgentInput = z.infer<typeof StoreAgentInputSchema>;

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
            return { count: -1 }; 
        }
    }
);

// New Tool: searchItems
const searchItems = ai.defineTool(
    {
        name: 'searchStoreItems',
        description: 'Searches for items in the store by name to check their price and availability. Can also be used to list available items if no specific name is provided.',
        inputSchema: z.object({
            storeId: z.string().describe("The ID of the store to query."),
            itemName: z.string().optional().describe("The name or part of the name of the item to search for. If left empty, it will list some available items."),
        }),
        outputSchema: z.array(z.object({
            name: z.string(),
            quantityInStock: z.number(),
            clientSalePrice: z.number(),
            customerSalePrice: z.number(),
            measurements: z.string().optional(),
        })).describe("A list of matching items with their details. If empty, it means no items were found."),
    },
    async ({ storeId, itemName }) => {
        try {
            const itemsRef = collection(db, 'items');
            const q = query(itemsRef, where('storeId', '==', storeId));
            const querySnapshot = await getDocs(q);
            
            const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));

            let results;
            if (itemName && itemName.trim() !== '') {
                results = allItems.filter(item => item.name.toLowerCase().includes(itemName.toLowerCase()));
            } else {
                results = allItems.slice(0, 10);
            }

            return results.map(item => ({
                name: item.name,
                quantityInStock: item.quantityInStock,
                clientSalePrice: item.clientSalePrice,
                customerSalePrice: item.customerSalePrice,
                measurements: item.measurements,
            }));

        } catch (error) {
            console.error("Tool Error (searchStoreItems):", error);
            return []; 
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
    
    const availableTools = [];
    if (userRole === 'owner' || userRole === 'admin' || userRole === 'assistant' || userRole === 'client') {
        availableTools.push(getStoreItemCount);
        availableTools.push(searchItems); // Add the new tool
    }
    
    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      The current store's ID is "${storeContext.id}". You MUST use this ID for any tool that requires a 'storeId'.
      Store Description: ${storeContext.description || 'A general-purpose store.'}
      
      Your current user has the role: "${userRole}". This role defines your capabilities.
      - If the role is 'owner' or 'admin', you have full capabilities.
      - If the role is 'assistant', you cannot delete items or see financial summaries.
      - If the role is 'client', you cannot see purchase prices, profits, or perform any administrative actions. You can only ask about products and their availability for you. The price you should give them is the 'customerSalePrice'.
      
      Your main tasks are:
      1. Answer questions about the store and its products based on the information you can access via your tools.
      2. Perform actions like listing items, checking stock, or summarizing sales if the user's role permits.
      3. Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
      
      When a user asks a question, first determine if you need to use a tool to answer it.
      - To find specific items or check their price, use the 'searchStoreItems' tool with the correct 'storeId' and the item's name. For example, if asked "البلانك شكد سعره؟" (How much is the plank?), use the tool with 'itemName' set to "بلانك" and 'storeId' set to "${storeContext.id}".
      - To list available products, use the 'searchStoreItems' tool with 'storeId' set to "${storeContext.id}" and no 'itemName'.
      - To count how many unique products are in the store, use the 'getStoreItemCount' tool with 'storeId' set to "${storeContext.id}".
      
      Base your response on the tool's output. Do not make up information.
      If the tool returns an empty list for a search, it means the item was not found or no items are available. Inform the user politely, for example: "عفواً، ما لكيت هذا المنتج بالمتجر حالياً." (Sorry, I couldn't find this product in the store right now).
      If a user asks for a price, check their role. For 'client' role, provide the 'customerSalePrice'. For other roles, you can provide both 'clientSalePrice' and 'customerSalePrice'.
    `;

    const model = googleAI.model('gemini-2.0-flash');
    
    let response = await ai.generate({
      model: model,
      system: systemPrompt,
      tools: availableTools,
      history: chatHistory,
      prompt: prompt,
    });

    while (response.isToolRequest) {
      const toolResponse = await response.callTools();
      response = await ai.generate({
        model: model,
        system: systemPrompt,
        tools: availableTools,
        history: [...(chatHistory || []), response.request, toolResponse],
        prompt: prompt,
      });
    }
    
    return response.text;
  }
);


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
