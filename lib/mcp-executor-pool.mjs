import pg from "pg";

/**
 * Unmounted lazy driver: constructed only by approved server wiring after
 * exact runtime configuration. No environment read, credential provision,
 * SQL execution during import, or arbitrary string connection options.
 * A single instance pins one reviewed config object for its process.
 *
 * @param {typeof pg.Pool} [PoolClass]
 */
export function createMcpExecutorPool(PoolClass=pg.Pool){
 /** @type {import("./mcp-runtime-configuration").McpExecutorConnectionOptions|null} */
 let pinned=null;
 let pool=null;
 const unavailable=()=>new Error("MCP executor connection unavailable");
 return {
  /**
   * @param {import("./mcp-runtime-configuration").McpExecutorConnectionOptions} options
   * @returns {Promise<import("./mcp-executor-adapter").McpExecutorConnection>}
   */
  async connect(options){
   try{
    if(!options||options.ssl?.rejectUnauthorized!==true||options.database!=="postgres"||options.max!==2||
       options.connectionTimeoutMillis!==2500||options.query_timeout!==7000||options.idleTimeoutMillis!==10000||
       (pinned!==null&&pinned!==options))throw unavailable();
    if(!pool){
     // Whitelist driver fields rather than spread any object or DSN/query
     // params; actual TLS certificate/host checks stay enabled.
     pinned=options;
     pool=new PoolClass({host:options.host,port:options.port,database:options.database,user:options.user,password:options.password,
      ssl:{rejectUnauthorized:true,...(options.ssl.ca?{ca:options.ssl.ca}:{})},max:2,connectionTimeoutMillis:2500,
      query_timeout:7000,idleTimeoutMillis:10000,allowExitOnIdle:true,application_name:"drashx-mcp-executor"});
     pool.on("error",()=>{/* avoid raw credential/driver error logs; broken idle clients removed by pg */});
    }
    const client=await pool.connect();
    return {
     query:(text,values)=>client.query(text,values?[...values]:undefined),
     release:destroy=>client.release(!!destroy),
    };
   }catch{throw unavailable();}
  },
  async close(){
   if(pool){
    // Keep configuration pinned even if shutdown fails; do not switch hosts.
    const closing=pool;pool=null;
    try{await closing.end();}catch{throw unavailable();}
   }
  },
 };
}
