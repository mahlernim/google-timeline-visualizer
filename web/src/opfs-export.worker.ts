import { createOpfsWorkerHandler } from './opfs-protocol';
import type { OpfsDirectoryHandleLike, OpfsWorkerRequest, OpfsWorkerResponse } from './opfs-protocol';

interface WorkerScopeLike {
  postMessage(message: OpfsWorkerResponse): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<OpfsWorkerRequest>) => void): void;
}

const workerScope = self as unknown as WorkerScopeLike;

const handle = createOpfsWorkerHandler(
  (response) => { workerScope.postMessage(response); },
  () => navigator.storage.getDirectory() as unknown as Promise<OpfsDirectoryHandleLike>,
);

workerScope.addEventListener('message', (event) => {
  void handle(event.data);
});
