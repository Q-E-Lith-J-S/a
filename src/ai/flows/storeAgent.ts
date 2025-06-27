
'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { UserRole, Item } from '@/types';
import { collection, getDocs, query, where, orderBy, addDoc, serverTimestamp, deleteDoc, doc, runTransaction } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// ===================================
//  Input and Output Schemas
// ===================================

const StoreAgentInputSchema = z.object({
  prompt: z.string().describe("The user's message or question."),
  chatHistory: z.array(z.object({
      role: z.enum(['user', 'model', 'tool']),
      parts: z.array(z.any())
  })).optional().describe("The history of the conversation."),
  storeContext: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().optional(),
  }),
  userRole: z.custom<UserRole>(),
});
export type StoreAgentInput = z.infer<typeof StoreAgentInputSchema>;

const DatabaseToolInputSchema = z.object({
    command: z.enum(['find', 'create', 'delete'])
        .describe("The database operation to perform: 'find' for searching, 'create' for adding new items, 'delete' for removing items."),
    payload: z.any().describe("The data for the command. For 'find', this can be { itemName: string } for a specific item, or an empty object {} to list available items. For 'create', it must be a full item object like { name: string, purchasePrice: number, ... }. For 'delete', it must be { itemName: 'exact-item-name' }."),
});

const DatabaseToolOutputSchema = z.object({
    success: z.boolean(),
    message: z.string().optional().describe("A summary message of the operation's result, to be shown to the AI model."),
    data: z.any().optional().describe("The data returned from the database, if any."),
});

// ===================================
//  Tool Definition (Static)
// ===================================

const databaseToolDefinition = ai.defineTool(
    {
        name: 'databaseTool',
        description: "The single, powerful tool for all inventory database operations. Use it to find, create, or delete items in the store's inventory. The store context is handled automatically.",
        inputSchema: DatabaseToolInputSchema,
        outputSchema: DatabaseToolOutputSchema,
    },
    async () => {
        // This is a placeholder. The actual execution is handled by executeDatabaseTool
        // inside the flow, which has the necessary context (storeId, userRole).
        // This structure is required by Genkit to have a static tool definition.
        throw new Error("Tool execution should be handled within the flow context.");
    }
);


// ===================================
//  Tool Execution Logic
// ===================================

const executeDatabaseTool = async (
    { command, payload }: z.infer<typeof DatabaseToolInputSchema>, 
    storeContext: { id: string }, 
    userRole: UserRole
): Promise<z.infer<typeof DatabaseToolOutputSchema>> => {
    const storeId = storeContext.id;
    const itemsRef = collection(db, 'items');

    if ((command === 'create' || command === 'delete') && !['owner', 'admin'].includes(userRole)) {
        return { success: false, message: `Access Denied: User with role '${userRole}' cannot perform the '${command}' operation.` };
    }

    try {
        switch (command) {
            case 'find': {
                const itemName = payload?.itemName as string | undefined;
                const q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
                
                const querySnapshot = await getDocs(q);
                const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
                
                let results = allItems;
                if (itemName) {
                    const searchTerm = itemName.trim().toLowerCase();
                    results = allItems.filter(item => item.name.trim().toLowerCase().includes(searchTerm));
                } else {
                    results = allItems.slice(0, 10); // Return top 10 if no specific item is requested
                }

                if (results.length === 0) {
                    return { success: true, message: "No items found matching the query." };
                }
                
                const dataToReturn = results.map(item => ({
                    name: item.name,
                    quantityInStock: item.quantityInStock,
                    clientSalePrice: item.clientSalePrice,
                    customerSalePrice: item.customerSalePrice,
                    measurements: item.measurements,
                }));

                return { success: true, message: `Found ${results.length} items.`, data: dataToReturn };
            }

            case 'create': {
                const itemData = payload as any;
                if (!itemData.name || itemData.purchasePrice === undefined || itemData.clientSalePrice === undefined || itemData.customerSalePrice === undefined) {
                    return { success: false, message: "Missing required fields for creation (name, purchasePrice, clientSalePrice, customerSalePrice)." };
                }
                const itemPayload = {
                    ...itemData,
                    storeId: storeId,
                    quantityInStock: itemData.quantityInStock || 0,
                    createdAt: serverTimestamp(),
                };
                await addDoc(itemsRef, itemPayload);
                return { success: true, message: `Item "${itemData.name}" was added successfully.` };
            }

            case 'delete': {
                const itemName = payload?.itemName as string | undefined;
                if (!itemName) {
                    return { success: false, message: "Item name must be provided for deletion." };
                }
                const q = query(itemsRef, where('storeId', '==', storeId), where('name', '==', itemName.trim()));
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) {
                    return { success: false, message: `No item found with the exact name: "${itemName}". Deletion failed.` };
                }
                if (querySnapshot.size > 1) {
                    return { success: false, message: `Multiple items found with the name "${itemName}". Please be more specific to delete.` };
                }

                await deleteDoc(doc(db, 'items', querySnapshot.docs[0].id));
                return { success: true, message: `Item "${itemName}" was deleted successfully.` };
            }
            
            default:
                return { success: false, message: `Unknown command: '${command}'.` };
        }
    } catch (error) {
        console.error("Error executing database tool:", error);
        return { success: false, message: `An internal error occurred: ${(error as Error).message}` };
    }
};


// ===================================
//  The Main AI Flow
// ===================================

const storeAgentFlow = ai.defineFlow(
  {
    name: 'storeAgentFlow',
    inputSchema: StoreAgentInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const { prompt, storeContext, userRole, chatHistory } = input;
    
    // This is the "mind" of the AI. It's the core instruction set.
    const systemPrompt = `
      You are an expert AI assistant for a store named "${storeContext.name}". 
      Your personality is a helpful and knowledgeable store employee, speaking in a friendly Iraqi dialect.
      You have a single, powerful tool called 'databaseTool' to interact with the store's inventory.
      The current store's ID is handled for you automatically. DO NOT ask the user for it.

      USER'S ROLE:
      The user you are speaking to has the role: "${userRole}". This defines THEIR capabilities.
      - 'owner' or 'admin': Can do everything (find, create, delete).
      - 'assistant' or 'client': Can only find/view items.
      You must check the user's role before executing create or delete operations. If a user has an insufficient role, you must politely decline.

      HOW TO USE YOUR 'databaseTool':
      You must choose a 'command' and build a 'payload'.

      1. TO FIND/SEARCH for items:
         - Command: 'find'
         - Payload: 
           - For a SPECIFIC item (e.g., "how much is the plank?"), the payload MUST be: \`{ "itemName": "plank" }\`.
           - For a GENERAL list (e.g., "what do you have?", "list items"), the payload MUST be an empty object: \`{}\`.

      2. TO CREATE an item:
         - Command: 'create'
         - You MUST gather all required information from the user first: name, purchasePrice, clientSalePrice, customerSalePrice.
         - The payload MUST be a complete object: \`{ "name": "...", "purchasePrice": ..., "clientSalePrice": ..., "customerSalePrice": ... }\`.

      3. TO DELETE an item:
         - Command: 'delete'
         - You MUST ask the user for confirmation first (e.g., "Are you sure you want to delete [item]?").
         - After they confirm, the payload MUST be: \`{ "itemName": "exact-item-name-to-delete" }\`.

      RESPONSE GUIDELINES:
      - When providing prices from the 'find' tool, check the user's role. For 'client', show ONLY 'customerSalePrice'. For other roles, you can show both.
      - If the tool returns a "No items found" message, inform the user politely.
      - Be conversational. Use phrases like "تدلل" or "بالخدمة".
    `;

    // Agentic Loop Implementation
    const history: any[] = chatHistory ? [...chatHistory] : [];
    history.push({ role: 'user', parts: [{ text: prompt }] });

    for (let i = 0; i < 5; i++) { // Loop to handle multiple tool calls if needed
      const generateResponse = await ai.generate({
        prompt: "Continue the conversation based on the history. Use your tools when necessary.",
        history: history,
        model: 'googleai/gemini-2.0-flash',
        system: systemPrompt,
        tools: [databaseToolDefinition],
        toolChoice: 'auto',
      });
      
      // Defensive check for blocked or empty responses
      if (!generateResponse.choices || generateResponse.choices.length === 0) {
        console.error('AI response was blocked or empty.', generateResponse);
        throw new Error("لم يتمكن الذكاء الاصطناعي من إنشاء رد. قد يكون السبب هو فلاتر الأمان أو مشكلة في الاتصال بالخدمة.");
      }

      const choice = generateResponse.choices[0];
      const part = choice.message.parts[0];
      
      history.push({ role: 'model', parts: choice.message.parts });

      if (part.toolRequest) {
        const toolResult = await executeDatabaseTool(part.toolRequest.input, storeContext, userRole);
        
        history.push({
          role: 'tool',
          parts: [{ toolResponse: { name: 'databaseTool', output: toolResult } }],
        });
        
        // After the tool runs, continue the loop to let the model generate a natural language response.
        continue; 
      }

      // If there's no tool request, it means the model has generated its final text response.
      return choice.message.parts.map(p => p.text).join('') || "An unexpected error occurred in the AI response.";
    }

    return "The request seems complex and took too long to process. Please try a simpler request.";
  }
);

// The exported function that the UI calls.
export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
