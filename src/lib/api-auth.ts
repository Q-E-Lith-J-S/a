
import { type NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ApiKey, Store } from '@/types';
import bcrypt from 'bcryptjs';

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
            const apiKeysRef = collection(db, 'apiKeys');
            const q = query(apiKeysRef, where('storeId', '==', storeId));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                return NextResponse.json({ error: 'Forbidden: Invalid API key or store ID.' }, { status: 403 });
            }

            let isValidKey = false;
            for (const doc of querySnapshot.docs) {
                const keyData = doc.data() as ApiKey;
                const match = await bcrypt.compare(apiKey, keyData.keyHash);
                if (match) {
                    isValidKey = true;
                    break;
                }
            }

            if (!isValidKey) {
                return NextResponse.json({ error: 'Forbidden: Invalid API key.' }, { status: 403 });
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
            return NextResponse.json({ error: 'Internal Server Error during authentication.' }, { status: 500 });
        }
    };
}
