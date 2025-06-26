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

const ItemDetailsSchema = z.array(z.object({
    name: z.string(),
    quantityInStock: z.number(),
    clientSalePrice: z.number(),
    customerSalePrice: z.number(),
    measurements: z.string().optional(),
})).describe("A list of items with their details. An empty list means no items were found.");


const findItems = ai.defineTool(
    {
        name: 'findItems',
        description: 'Searches for items in the store. Can search for a specific item by name or list available items if no name is provided.',
        inputSchema: z.object({
            storeId: z.string().describe("The ID of the store to query."),
            itemName: z.string().optional().describe("The name of the item to search for. If omitted, a general list of available items will be returned."),
        }),
        outputSchema: ItemDetailsSchema,
    },
    async ({ storeId, itemName }) => {
        try {
            const itemsRef = collection(db, 'items');
            let q;
            if (itemName) {
                // This is a simplified search. For a full-text search, a dedicated service like Algolia would be better.
                // We will filter in-memory for this example to support partial matches.
                q = query(itemsRef, where('storeId', '==', storeId));
            } else {
                q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'), limit(10));
            }
            
            const querySnapshot = await getDocs(q);
            const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
            
            let results = allItems;
            if (itemName) {
                const searchTerm = itemName.trim().toLowerCase();
                results = allItems.filter(item => item.name.trim().toLowerCase().includes(searchTerm));
            }

            return results.map(item => ({
                name: item.name,
                quantityInStock: item.quantityInStock,
                clientSalePrice: item.clientSalePrice,
                customerSalePrice: item.customerSalePrice,
                measurements: item.measurements,
            }));
        } catch (error) {
            console.error("Tool Error (findItems):", error);
            return []; // Return an empty array on error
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
    
    // The agent now has one powerful tool.
    const availableTools = [findItems, getStoreItemCount];
    
    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      The current store's ID is "${storeContext.id}". You MUST use this ID for any tool that requires a 'storeId'.
      Store Description: ${storeContext.description || 'A general-purpose store.'}
      
      Your current user has the role: "${userRole}". This role defines your capabilities.
      - If the role is 'owner' or 'admin', you have full capabilities.
      - If the role is 'assistant', you cannot delete items or see financial summaries.
      - If the role is 'client', you cannot see purchase prices, profits, or perform any administrative actions. You can only ask about products and their availability for you. The price you should give them is the 'customerSalePrice'.
      
      Your main tasks are to answer questions about the store and its products by using the 'findItems' tool.
      
      TOOL USAGE RULES:
      1. To find a SPECIFIC item and check its price or availability, use the 'findItems' tool and provide the 'itemName'. For example, if asked "البلانك شكد سعره؟", you MUST call the tool with 'itemName' set to "بلانك".
      2. If the user asks a GENERAL question about what is available (e.g., "شنو موجود منتجات؟", "اعرض لي المخزن"), you MUST use the 'findItems' tool but OMIT the 'itemName' parameter.
      3. To count all unique items in the store, use the 'getStoreItemCount' tool.
      
      RESPONSE GUIDELINES:
      - Base your response *only* on the tool's output. Do not make up information.
      - If a tool returns an empty list for a search, it means the item was not found or no items are available. Inform the user politely, for example: "عفواً، ما لكيت هذا المنتج بالمتجر حالياً." (Sorry, I couldn't find this product in the store right now).
      - If a user asks for a price, check their role. For 'client' role, provide the 'customerSalePrice'. For other roles, you can provide both 'clientSalePrice' and 'customerSalePrice'.
      - Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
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


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
