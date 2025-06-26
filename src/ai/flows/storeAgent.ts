'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { UserRole, Item } from '@/types';
import { collection, getDocs, query, where, limit, orderBy, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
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
    
    // Tools are defined INSIDE the flow to have access to the storeContext.
    // This is a more robust pattern as the LLM doesn't need to be aware of the storeId.

    const findItems = ai.defineTool(
        {
            name: 'findItems',
            description: 'Searches for items in the store. Can search for a specific item by name or list available items if no name is provided.',
            inputSchema: z.object({
                itemName: z.string().optional().describe("The name of the item to search for. If omitted, a general list of available items will be returned."),
            }),
            outputSchema: ItemDetailsSchema,
        },
        async ({ itemName }) => {
            try {
                const storeId = storeContext.id; // Get storeId from closure
                const itemsRef = collection(db, 'items');
                let q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
                
                const querySnapshot = await getDocs(q);
                const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
                
                let results = allItems;
                if (itemName) {
                    const searchTerm = itemName.trim().toLowerCase();
                    results = allItems.filter(item => item.name.trim().toLowerCase().includes(searchTerm));
                } else {
                    results = allItems.slice(0, 10); // Limit to 10 if no search term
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
                return [];
            }
        }
    );

    const getStoreItemCount = ai.defineTool(
        {
            name: 'getStoreItemCount',
            description: 'Gets the total number of unique items defined for the current store.',
            inputSchema: z.object({}), // No input needed from LLM
            outputSchema: z.object({
                count: z.number().describe("The total number of items.")
            }),
        },
        async () => {
            try {
                const storeId = storeContext.id; // Get storeId from closure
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

    const createItem = ai.defineTool(
        {
            name: 'createItem',
            description: 'Adds a new item to the store inventory. All prices are required.',
            inputSchema: z.object({
                name: z.string().describe("The name of the new item."),
                purchasePrice: z.number().describe("The cost price of the item."),
                clientSalePrice: z.number().describe("The selling price for wholesale clients."),
                customerSalePrice: z.number().describe("The selling price for retail customers."),
                notes: z.string().optional().describe("Any additional notes about the item."),
                measurements: z.string().optional().describe("Measurements of the item."),
            }),
            outputSchema: z.object({
                success: z.boolean(),
                message: z.string(),
            }),
        },
        async (itemData) => {
            try {
                const storeId = storeContext.id; // Get storeId from closure
                const itemPayload = {
                    ...itemData,
                    storeId: storeId,
                    quantityInStock: 0,
                    createdAt: serverTimestamp(),
                };
                await addDoc(collection(db, 'items'), itemPayload);
                return { success: true, message: `تمت إضافة المنتج "${itemData.name}" بنجاح.` };
            } catch (error) {
                console.error("Tool Error (createItem):", error);
                return { success: false, message: "حدث خطأ أثناء محاولة إضافة المنتج." };
            }
        }
    );

    const deleteItem = ai.defineTool(
        {
            name: 'deleteItem',
            description: 'Deletes an item from the store by its exact name. This action is permanent and cannot be undone.',
            inputSchema: z.object({
                itemName: z.string().describe("The exact name of the item to delete."),
            }),
            outputSchema: z.object({
                success: z.boolean(),
                message: z.string(),
            }),
        },
        async ({ itemName }) => {
            try {
                const storeId = storeContext.id; // Get storeId from closure
                const itemsRef = collection(db, 'items');
                const q = query(itemsRef, where('storeId', '==', storeId), where('name', '==', itemName.trim()));
                
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) {
                    return { success: false, message: `لم يتم العثور على منتج بهذا الاسم بالضبط: "${itemName}".` };
                }

                if (querySnapshot.size > 1) {
                    return { success: false, message: `تم العثور على عدة منتجات بنفس الاسم "${itemName}". يرجى تحديد المنتج بشكل أدق أو حذفه من الواجهة.` };
                }

                const itemDoc = querySnapshot.docs[0];
                await deleteDoc(doc(db, 'items', itemDoc.id));
                
                return { success: true, message: `تم حذف المنتج "${itemName}" بنجاح.` };
            } catch (error) {
                console.error("Tool Error (deleteItem):", error);
                return { success: false, message: "حدث خطأ أثناء محاولة حذف المنتج." };
            }
        }
    );


    const availableTools = [findItems, getStoreItemCount, createItem, deleteItem];
    
    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      You do not need to ask for the store ID; it is handled automatically.
      Store Description: ${storeContext.description || 'A general-purpose store.'}
      
      The user you are speaking to has the role: "${userRole}". This role defines THEIR capabilities on the site, not yours. You are the assistant.
      - If their role is 'owner' or 'admin', they have full capabilities, including adding and deleting.
      - If their role is 'assistant', they cannot delete items.
      - If their role is 'client', they cannot add or delete items, see purchase prices, or perform any administrative actions.
      
      Your main tasks are to answer questions about the store, and manage products using the available tools.
      
      TOOL USAGE RULES:
      1. FINDING ITEMS ('findItems' tool):
         - To find a SPECIFIC item and check its price or availability, use the 'findItems' tool and provide the 'itemName'. For example, if asked "البلانك شكد سعره؟", you MUST call the tool with 'itemName' set to "بلانك".
         - If the user asks a GENERAL question about what is available (e.g., "شنو موجود منتجات؟", "اعرض لي المخزن"), you MUST use the 'findItems' tool but OMIT the 'itemName' parameter.
      2. COUNTING ITEMS ('getStoreItemCount' tool):
         - To count all unique items in the store, use the 'getStoreItemCount' tool.
      3. CREATING ITEMS ('createItem' tool):
         - If a user with 'owner' or 'admin' role asks to add a new product (e.g. "ضيفلي منتج جديد اسمه ... وسعره ..."), use the 'createItem' tool.
         - You MUST gather all required information (name, purchasePrice, clientSalePrice, customerSalePrice) from the user before calling the tool.
      4. DELETING ITEMS ('deleteItem' tool):
         - Deletion is a PERMANENT action. Before using the 'deleteItem' tool, you MUST ask the user for confirmation. For example: "هل أنت متأكد من حذف المنتج '...'؟ لا يمكن التراجع عن هذا الإجراء."
         - Only proceed with deletion if the user explicitly confirms (e.g., "نعم", "متأكد", "احذفه").
         - Only 'owner' or 'admin' roles can delete. If an 'assistant' or 'client' asks to delete, politely refuse.

      RESPONSE GUIDELINES:
      - Base your response *only* on the tool's output. Do not make up information.
      - If a tool returns an empty list for a search, it means the item was not found. Inform the user politely.
      - When providing prices, check the user's role. For 'client', show 'customerSalePrice'. For others, show both 'clientSalePrice' and 'customerSalePrice'.
      - Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
    `;

    const { response } = await ai.generate({
      prompt,
      history: chatHistory,
      model: 'googleai/gemini-2.0-flash',
      system: systemPrompt,
      tools: availableTools,
    });
    
    return response.text;
  }
);


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
