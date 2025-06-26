'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { UserRole, Item } from '@/types';
import { collection, getDocs, query, where, orderBy, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const StoreAgentInputSchema = z.object({
  prompt: z.string().describe("The user's message or question."),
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


const storeAgentFlow = ai.defineFlow(
  {
    name: 'storeAgentFlow',
    inputSchema: StoreAgentInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const { prompt, storeContext, userRole, chatHistory } = input;
    
    // This single, powerful tool gives the AI the ability to perform multiple actions.
    // The AI's job is to choose the right command and construct the correct payload.
    const databaseTool = ai.defineTool(
        {
            name: 'databaseTool',
            description: 'The single tool for all database operations: finding, creating, or deleting items. You must choose the correct command and provide the data.',
            inputSchema: z.object({
                command: z.enum(['find', 'create', 'delete'])
                    .describe("The operation to perform."),
                payload: z.any().describe("The data required for the command. For 'find' or 'delete', this is { itemName: string }. For 'create', this is { name: string, purchasePrice: number, clientSalePrice: number, customerSalePrice: number, ... }."),
            }),
            outputSchema: z.any(),
        },
        async ({ command, payload }) => {
            const storeId = storeContext.id;
            const itemsRef = collection(db, 'items');

            switch (command) {
                case 'find': {
                    const itemName = payload?.itemName as string | undefined;
                    let q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
                    
                    const querySnapshot = await getDocs(q);
                    const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
                    
                    let results = allItems;
                    if (itemName) {
                        const searchTerm = itemName.trim().toLowerCase();
                        results = allItems.filter(item => item.name.trim().toLowerCase().includes(searchTerm));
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
                }

                case 'create': {
                    const itemData = payload as any;
                     try {
                        const itemPayload = {
                            ...itemData,
                            storeId: storeId,
                            quantityInStock: 0,
                            createdAt: serverTimestamp(),
                        };
                        await addDoc(itemsRef, itemPayload);
                        return { success: true, message: `تمت إضافة المنتج "${itemData.name}" بنجاح.` };
                    } catch (error) {
                        return { success: false, message: "حدث خطأ أثناء محاولة إضافة المنتج." };
                    }
                }

                case 'delete': {
                    const itemName = payload?.itemName as string | undefined;
                    if (!itemName) return { success: false, message: "يجب تحديد اسم المنتج للحذف." };
                     try {
                        const q = query(itemsRef, where('storeId', '==', storeId), where('name', '==', itemName.trim()));
                        const querySnapshot = await getDocs(q);

                        if (querySnapshot.empty) return { success: false, message: `لم يتم العثور على منتج بهذا الاسم بالضبط: "${itemName}".` };
                        if (querySnapshot.size > 1) return { success: false, message: `تم العثور على عدة منتجات بنفس الاسم "${itemName}".` };

                        await deleteDoc(doc(db, 'items', querySnapshot.docs[0].id));
                        return { success: true, message: `تم حذف المنتج "${itemName}" بنجاح.` };
                    } catch (error) {
                        return { success: false, message: "حدث خطأ أثناء محاولة حذف المنتج." };
                    }
                }
                
                default:
                    return { success: false, message: "أمر غير معروف." };
            }
        }
    );

    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      You have a single, powerful tool called 'databaseTool' to interact with the store's inventory.

      USER'S ROLE:
      The user you are speaking to has the role: "${userRole}". This defines THEIR capabilities, not yours. You are the assistant.
      - 'owner' or 'admin': Can do everything.
      - 'assistant': Cannot delete.
      - 'client': Can only view items.
      
      HOW TO USE YOUR 'databaseTool':
      You must choose a 'command' and build a 'payload'.

      1. TO FIND/SEARCH for items:
         - Use the 'find' command.
         - If the user asks for a SPECIFIC item (e.g., "how much is the plank?"), your payload MUST be: \`{ itemName: "plank" }\`
         - If the user asks for a GENERAL list (e.g., "what do you have?", "list items"), your payload MUST be an empty object: \`{}\` or you can omit it.

      2. TO CREATE an item:
         - First, check if the user is an 'owner' or 'admin'. If not, politely refuse.
         - Use the 'create' command.
         - You MUST gather all required information from the user first: name, purchasePrice, clientSalePrice, customerSalePrice.
         - Your payload MUST be an object with these fields: \`{ name: "...", purchasePrice: ..., clientSalePrice: ..., customerSalePrice: ... }\`
      
      3. TO DELETE an item:
         - First, check if the user is an 'owner' or 'admin'. If not, politely refuse.
         - Use the 'delete' command.
         - This is a DANGEROUS action. You MUST ask for confirmation first (e.g., "Are you sure?").
         - If they confirm, your payload MUST be: \`{ itemName: "exact-item-name" }\`

      RESPONSE GUIDELINES:
      - When providing prices, check the user's role. For 'client', show 'customerSalePrice'. For others, show both 'clientSalePrice' and 'customerSalePrice'.
      - If a search tool returns an empty list, it means the item was not found. Inform the user politely.
      - Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
    `;

    const { response } = await ai.generate({
      prompt,
      history: chatHistory,
      model: 'googleai/gemini-2.0-flash',
      system: systemPrompt,
      tools: [databaseTool],
    });
    
    return response.text;
  }
);


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
