// Persistência local: wrapper mínimo e sem dependências sobre IndexedDB.
// A arquitetura (spec 03) aponta SQLite/OPFS + FTS5 como motor de produção.
// Aqui isolamos o acesso em uma interface `StorageAdapter` para que o motor
// SQLite/WASM possa ser plugado sem tocar no domínio. O IndexedDB é o adaptador
// padrão da v1 (confiável, offline, sem binário WASM).

export interface StorageAdapter {
  init(): Promise<void>
  put(store: string, key: string, value: unknown): Promise<void>
  get<T>(store: string, key: string): Promise<T | undefined>
  getAll<T>(store: string): Promise<T[]>
  delete(store: string, key: string): Promise<void>
  clear(store: string): Promise<void>
}

const DB_NAME = 'pep-go'
const DB_VERSION = 1
const STORES = ['events', 'audit', 'attachments', 'kv', 'locker']

class IndexedDbAdapter implements StorageAdapter {
  private db: IDBDatabase | null = null

  async init(): Promise<void> {
    if (this.db) return
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        for (const s of STORES) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  private tx(store: string, mode: IDBTransactionMode): IDBObjectStore {
    if (!this.db) throw new Error('StorageAdapter não inicializado')
    return this.db.transaction(store, mode).objectStore(store)
  }

  private reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  async put(store: string, key: string, value: unknown): Promise<void> {
    await this.reqToPromise(this.tx(store, 'readwrite').put(value, key))
  }
  async get<T>(store: string, key: string): Promise<T | undefined> {
    return this.reqToPromise(this.tx(store, 'readonly').get(key) as IDBRequest<T | undefined>)
  }
  async getAll<T>(store: string): Promise<T[]> {
    return this.reqToPromise(this.tx(store, 'readonly').getAll() as IDBRequest<T[]>)
  }
  async delete(store: string, key: string): Promise<void> {
    await this.reqToPromise(this.tx(store, 'readwrite').delete(key))
  }
  async clear(store: string): Promise<void> {
    await this.reqToPromise(this.tx(store, 'readwrite').clear())
  }
}

export const storage: StorageAdapter = new IndexedDbAdapter()
