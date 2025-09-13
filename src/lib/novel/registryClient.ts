import {
  switchChain,
  writeContract,
  deployContract,
  waitForTransactionReceipt,
  getAccount,
  readContract,
} from '@wagmi/core';
import type { Address, Abi } from 'viem';
import { wagmiConfig } from '$lib/web3/config';

/** 把 env 数字映射成 wagmiConfig 已配置链（避免 TS 报 union 类型错） */
type ChainId = (typeof wagmiConfig)['chains'][number]['id'];
function pickRegistryChainId(): ChainId {
  const envId = Number(import.meta.env.VITE_REGISTRY_CHAIN_ID ?? 8453);
  const hit = wagmiConfig.chains.find((c) => c.id === envId);
  if (!hit) {
    const ids = wagmiConfig.chains.map((c) => c.id).join(', ');
    throw new Error(`[Registry] chainId=${envId} 不在 wagmiConfig.chains: [${ids}]`);
  }
  return hit.id as ChainId;
}

/** 单链 Registry 配置：地址写进 .env(.production) */
export const REGISTRY = {
  chainId: pickRegistryChainId(),
  address: (import.meta.env.VITE_REGISTRY_ADDRESS || '') as `0x${string}` | '',
} as const;

/** ✅ 确保钱包真的切到 target 链（不再用 getChainId().catch，改轮询 getAccount） */
async function ensureChain(target: ChainId) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const nowId = () => {
    const acc = getAccount(wagmiConfig);
    return acc?.chain?.id ?? (acc as any)?.chainId ?? null;
  };

  if (nowId() !== target) {
    await switchChain(wagmiConfig, { chainId: target }); // 弹钱包切链
  }
  // 少数钱包状态有延迟，这里轮询等待最多 ~3s
  for (let i = 0; i < 20; i++) {
    if (nowId() === target) return;
    await sleep(150);
  }
  throw new Error(
    `钱包未切换成功：当前 ${nowId()}，目标 ${target}。请在钱包里手动切换或检查 VITE_REGISTRY_CHAIN_ID。`
  );
}

/** 你给的 ABI（constructor/total/entry/register/... 全量） */
export const REGISTRY_ABI = [
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'nonpayable',
    type: 'constructor',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'uint256', name: 'id', type: 'uint256' },
      { indexed: false, internalType: 'uint64', name: 'chainId', type: 'uint64' },
      { indexed: true, internalType: 'address', name: 'hubOrBook', type: 'address' },
      { indexed: false, internalType: 'string', name: 'uri', type: 'string' },
      { indexed: true, internalType: 'address', name: 'author', type: 'address' },
    ],
    name: 'Registered',
    type: 'event',
  },
  {
    inputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    name: 'entries',
    outputs: [
      { internalType: 'uint64', name: 'chainId', type: 'uint64' },
      { internalType: 'address', name: 'hubOrBook', type: 'address' },
      { internalType: 'string', name: 'uri', type: 'string' },
      { internalType: 'address', name: 'author', type: 'address' },
      { internalType: 'uint64', name: 'createdAt', type: 'uint64' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: 'i', type: 'uint256' }],
    name: 'entry',
    outputs: [
      { internalType: 'uint64', name: 'chainId', type: 'uint64' },
      { internalType: 'address', name: 'hubOrBook', type: 'address' },
      { internalType: 'string', name: 'uri', type: 'string' },
      { internalType: 'address', name: 'author', type: 'address' },
      { internalType: 'uint64', name: 'createdAt', type: 'uint64' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'uint64', name: 'chainId', type: 'uint64' },
      { internalType: 'address', name: 'hubOrBook', type: 'address' },
      { internalType: 'string', name: 'uri', type: 'string' },
    ],
    name: 'register',
    outputs: [{ internalType: 'uint256', name: 'id', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'bytes32', name: '', type: 'bytes32' }],
    name: 'seen',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'total',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const satisfies Abi;

/** 你给的 Bytecode（0x 开头完整串） */
export const REGISTRY_BYTECODE =
  '0x6080604052348015600e575f5ffd5b50604051610fd8380380610fd88339818101604052810190602e9190608a565b5060b0565b5f5ffd5b5f73ffffffffffffffffffffffffffffffffffffffff82169050919050565b5f605e826037565b9050919050565b606c816056565b81146075575f5ffd5b50565b5f815190506084816065565b92915050565b5f60208284031215609c57609b6033565b5b5f60a7848285016078565b91505092915050565b610f1b806100bd5f395ff3fe608060405234801561000f575f5ffd5b5060043610610055575f3560e01c8063259ec3ef146100595780632ddbd13a14610089578063b30906d4146100a7578063beeb3f34146100db578063e2095c071461010b575b5f5ffd5b610073600480360381019061006e91906107e1565b61013f565b604051610080919061086a565b60405180910390f35b61009161044c565b60405161009e919061086a565b60405180910390f35b6100c160048036038101906100bc91906108ad565b610457565b6040516100d2959493929190610966565b60405180910390f35b6100f560048036038101906100f091906109f1565b610582565b6040516101029190610a36565b60405180910390f35b610125600480360381019061012091906108ad565b61059f565b604051610136959493929190610966565b60405180910390f35b5f5f858585856040516020016101589493929190610a89565b60405160208183030381529060405280519060200120905060015f8281526020019081526020015f205f9054906101000a900460ff16156101ce576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004016101c590610b11565b60405180910390fd5b6001805f8381526020019081526020015f205f6101000a81548160ff0219169083151502179055505f6040518060a001604052808867ffffffffffffffff1681526020018773ffffffffffffffffffffffffffffffffffffffff16815260200186868080601f0160208091040260200160405190810160405280939291908181526020018383808284375f81840152601f19601f8201169050808301925050505050505081526020013373ffffffffffffffffffffffffffffffffffffffff1681526020014267ffffffffffffffff16815250908060018154018082558091505060019003905f5260205f2090600302015f909190919091505f820151815f015f6101000a81548167ffffffffffffffff021916908367ffffffffffffffff1602179055506020820151815f0160086101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff160217905550604082015181600101908161034e9190610d59565b506060820151816002015f6101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff16021790555060808201518160020160146101000a81548167ffffffffffffffff021916908367ffffffffffffffff160217905550505060015f805490506103d79190610e55565b91503373ffffffffffffffffffffffffffffffffffffffff168573ffffffffffffffffffffffffffffffffffffffff16837f06525d63d83e5aae5d04649d7e19c76f3ef36b36ffd6cc71a0ecdc84c63f846e89888860405161043b93929190610e88565b60405180910390a450949350505050565b5f5f80549050905090565b5f8181548110610465575f80fd5b905f5260205f2090600302015f91509050805f015f9054906101000a900467ffffffffffffffff1690805f0160089054906101000a900473ffffffffffffffffffffffffffffffffffffffff16908060010180546104c290610b89565b80601f01602080910402602001604051908101604052809291908181526020018280546104ee90610b89565b80156105395780601f1061051057610100808354040283529160200191610539565b820191905f5260205f20905b81548152906001019060200180831161051c57829003601f168201915b505050505090806002015f9054906101000a900473ffffffffffffffffffffffffffffffffffffffff16908060020160149054906101000a900467ffffffffffffffff16905085565b6001602052805f5260405f205f915054906101000a900460ff1681565b5f5f60605f5f5f5f87815481106105b9576105b8610eb8565b5b905f5260205f2090600302019050805f015f9054906101000a900467ffffffffffffffff16815f0160089054906101000a900473ffffffffffffffffffffffffffffffffffffffff1682600101836002015f9054906101000a900473ffffffffffffffffffffffffffffffffffffffff168460020160149054906101000a900467ffffffffffffffff1682805461064f90610b89565b80601f016020809104026020016040519081016040528092919081815260200182805461067b90610b89565b80156106c65780601f1061069d576101008083540402835291602001916106c6565b820191905f5260205f20905b8154815290600101906020018083116106a957829003601f168201915b50505050509250955095509550955095505091939590929450565b5f5ffd5b5f5ffd5b5f67ffffffffffffffff82169050919050565b610705816106e9565b811461070f575f5ffd5b50565b5f81359050610720816106fc565b92915050565b5f73ffffffffffffffffffffffffffffffffffffffff82169050919050565b5f61074f82610726565b9050919050565b61075f81610745565b8114610769575f5ffd5b50565b5f8135905061077a81610756565b92915050565b5f5ffd5b5f5ffd5b5f5ffd5b5f5f83601f8401126107a1576107a0610780565b5b8235905067ffffffffffffffff8111156107be576107bd610784565b5b6020830191508360018202830111156107da576107d9610788565b5b9250929050565b5f5f5f5f606085870312156107f9576107f86106e1565b5b5f61080687828801610712565b94505060206108178782880161076c565b935050604085013567ffffffffffffffff811115610838576108376106e5565b5b6108448782880161078c565b925092505092959194509250565b5f819050919050565b61086481610852565b82525050565b5f60208201905061087d5f83018461085b565b92915050565b61088c81610852565b8114610896575f5ffd5b50565b5f813590506108a781610883565b92915050565b5f602082840312156108c2576108c16106e1565b5b5f6108cf84828501610899565b91505092915050565b6108e1816106e9565b82525050565b6108f081610745565b82525050565b5f81519050919050565b5f82825260208201905092915050565b8281835e5f83830152505050565b5f601f19601f8301169050919050565b5f610938826108f6565b6109428185610900565b9350610952818560208601610910565b61095b8161091e565b840191505092915050565b5f60a0820190506109795f8301886108d8565b61098660208301876108e7565b8181036040830152610998818661092e565b90506109a760608301856108e7565b6109b460808301846108d8565b9695505050505050565b5f819050919050565b6109d0816109be565b81146109da575f5ffd5b50565b5f813590506109eb816109c7565b92915050565b5f60208284031215610a0657610a056106e1565b5b5f610a13848285016109dd565b91505092915050565b5f8115159050919050565b610a3081610a1c565b82525050565b5f602082019050610a495f830184610a27565b92915050565b828183375f83830152505050565b5f610a688385610900565b9350610a75838584610a4f565b610a7e8361091e565b840190509392505050565b5f606082019050610a9c5f8301876108d8565b610aa960208301866108e7565b8181036040830152610abc818486610a5d565b905095945050505050565b7f616c7265616479000000000000000000000000000000000000000000000000005f82015250565b5f610afb600783610900565b9150610b0682610ac7565b602082019050919050565b5f6020820190508181035f830152610b2881610aef565b9050919050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52604160045260245ffd5b7f4e487b71000000000000000000000000000000000000000000000000000000005f52602260045260245ffd5b5f6002820490506001821680610ba057607f821691505b602082108103610bb357610bb2610b5c565b5b50919050565b5f819050815f5260205f209050919050565b5f6020601f8301049050919050565b5f82821b905092915050565b5f60088302610c157fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff82610bda565b610c1f8683610bda565b95508019841693508086168417925050509392505050565b5f819050919050565b5f610c5a610c55610c5084610852565b610c37565b610852565b9050919050565b5f819050919050565b610c7383610c40565b610c87610c7f82610c61565b848454610be6565b825550505050565b5f5f905090565b610c9e610c8f565b610ca9818484610c6a565b505050565b5b81811015610ccc57610cc15f82610c96565b600181019050610caf565b5050565b601f821115610d1157610ce281610bb9565b610ceb84610bcb565b81016020851015610cfa578190505b610d0e610d0685610bcb565b830182610cae565b50505b505050565b5f82821c905092915050565b5f610d315f1984600802610d16565b1980831691505092915050565b5f610d498383610d22565b9150826002028217905092915050565b610d62826108f6565b67ffffffffffffffff811115610d7b57610d7a610b2f565b5b610d858254610b89565b610d90828285610cd0565b5f60209050601f831160018114610dc1575f8415610daf578287015190505b610db98582610d3e565b865550610e20565b601f198416610dcf86610bb9565b5f5b82811015610df657848901518255600182019150602085019450602081019050610dd1565b86831015610e135784890151610e0f601f891682610d22565b8355505b6001600288020188555050505b505050505050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52601160045260245ffd5b5f610e5f82610852565b9150610e6a83610852565b9250828203905081811115610e8257610e81610e28565b5b92915050565b5f604082019050610e9b5f8301866108d8565b8181036020830152610eae818486610a5d565b9050949350505050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52603260045260245ffdfea26469706673582212202193fc8e8da3dfc713de0c632bd0ada610a680311ee2c3600742c3923e78430364736f6c634300081e0033' as `0x${string}`;

/** 写目录：发布成功后登记一条（写在 REGISTRY.chainId 上） */
export async function registerBookOnRegistry(params: {
  chainId: number;
  hubOrBook: Address;
  uri: string;
}): Promise<`0x${string}`> {
  if (!REGISTRY.address) throw new Error('Registry 地址未配置（VITE_REGISTRY_ADDRESS）');
  await ensureChain(REGISTRY.chainId);
  const hash = await writeContract(wagmiConfig, {
    address: REGISTRY.address as Address,
    abi: REGISTRY_ABI,
    functionName: 'register',
    args: [BigInt(params.chainId), params.hubOrBook, params.uri],
    chainId: REGISTRY.chainId,
  });
  return hash;
}

/** 一键部署：返回 { address, hash } */
export async function deployRegistryAdmin(admin: Address) {
  await ensureChain(REGISTRY.chainId);
  const hash = await deployContract(wagmiConfig, {
    abi: REGISTRY_ABI,
    bytecode: REGISTRY_BYTECODE,
    args: [admin],
    chainId: REGISTRY.chainId,
  });
  const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
  const address = receipt.contractAddress as Address | undefined;
  if (!address) throw new Error('部署已上链，但收据未返回 contractAddress');
  return { address, hash };
}

/* ==================== 读取目录（给首页/列表用；纯 read，不需要连钱包） ==================== */
export type RegistryEntry = {
  chainId: number;
  hubOrBook: Address;
  uri: string;
  author: Address;
  createdAt: number; // 秒
};

export async function getRegistryTotal(): Promise<number> {
  if (!REGISTRY.address) return 0;
  const total = await readContract(wagmiConfig, {
    address: REGISTRY.address as Address,
    abi: REGISTRY_ABI,
    functionName: 'total',
    chainId: REGISTRY.chainId,
  });
  return Number(total);
}

/** 分页读取 entries[i]；from 起始下标，limit 条数 */
export async function getRegistryEntries(from = 0, limit = 100): Promise<RegistryEntry[]> {
  if (!REGISTRY.address) return [];

  const total = await getRegistryTotal();
  const start = Math.max(0, from);
  const end = Math.min(total, start + limit);
  if (end <= start) return [];

  const idxs = Array.from({ length: end - start }, (_, k) => BigInt(start + k));

  const rows = await Promise.all(
    idxs.map((i) =>
      readContract(wagmiConfig, {
        address: REGISTRY.address as Address,
        abi: REGISTRY_ABI,
        functionName: 'entry',
        args: [i],
        chainId: REGISTRY.chainId,
      })
    )
  );

  // 兼容 tuple 或对象返回
  return rows.map((r: any) => ({
    chainId: Number(r.chainId ?? r[0]),
    hubOrBook: (r.hubOrBook ?? r[1]) as Address,
    uri: String(r.uri ?? r[2]),
    author: (r.author ?? r[3]) as Address,
    createdAt: Number(r.createdAt ?? r[4]),
  }));
}
