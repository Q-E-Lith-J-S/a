
import { type NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ApiKey, Store } from '@/types';

type AuthenticatedContext = {
    store: Store;
};

type AuthenticatedHandler = (
    req: NextRequest, 
    context: { params: { storeId: string; [key: string]: string | string[] | undefined } },
    authContext: AuthenticatedContext
) => Promise<NextResponse>;


export function withApiKeyAuth(handler: AuthenticatedHandler) {
    return async (
        req: NextRequest, 
        context: { params: { storeId: string; [key: string]: string | string[] | undefined } }
    ): Promise<NextResponse> => {
        const apiKey = req.headers.get('X-API-Key');
        const { storeId } = context.params;

        if (!apiKey) {
            return NextResponse.json({ error: 'Unauthorized: API key is missing.' }, { status: 401 });
        }
        if (!storeId) {
            return NextResponse.json({ error: 'Bad Request: Store ID is missing in the URL.' }, { status: 400 });
        }

        try {
            // Simplified query: Find the key by its value. 
            // Note: This still benefits from an index on the 'key' field for performance, 
            // but is less prone to complex index errors.
            const apiKeysRef = collection(db, 'apiKeys');
            const q = query(apiKeysRef, where('key', '==', apiKey));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                return NextResponse.json({ error: 'Forbidden: Invalid API key.' }, { status: 403 });
            }

            const apiKeyDoc = querySnapshot.docs[0];
            const apiKeyData = apiKeyDoc.data() as ApiKey;

            // Important: Verify the key is for the correct store.
            if (apiKeyData.storeId !== storeId) {
                 return NextResponse.json({ error: 'Forbidden: API key is not valid for this store.' }, { status: 403 });
            }

            // Key is valid, now fetch the store details to pass to the handler
             const storeRef = doc(db, 'stores', storeId);
             const storeSnap = await getDoc(storeRef);
             if (!storeSnap.exists()) {
                return NextResponse.json({ error: 'Forbidden: Store not found.' }, { status: 403 });
             }
             const store = { id: storeSnap.id, ...storeSnap.data() } as Store;

            return handler(req, context, { store });

        } catch (error) {
            console.error('API Authentication Error:', error);
            if ((error as any).code === 'failed-precondition') {
                 return NextResponse.json({ 
                     error: 'Firestore index required. Please create a single-field index on the "key" field in the "apiKeys" collection.' 
                    }, { status: 500 });
            }
            return NextResponse.json({ error: 'Internal Server Error during authentication.' }, { status: 500 });
        }
    };
}
