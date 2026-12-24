; ModuleID = 'branches.c'
source_filename = "branches.c"
target datalayout = "e-m:e-p:32:32-p10:8:8-p20:8:8-i64:64-i128:128-f128:64-n32:64-S128-ni:1:10:20"
target triple = "wasm32-unknown-emscripten"

$__covrec_C75A9C6D3FEB6215u = comdat any

$__covrec_24C90E62894EBDE0u = comdat any

$__covrec_BCCA2EC2D5D94ADFu = comdat any

$__covrec_4D2957F45EDC634Bu = comdat any

@__profn_judge = private constant [5 x i8] c"judge"
@last_error = hidden global i32 0, align 4, !dbg !0
@__profn_advance = private constant [7 x i8] c"advance"
@__profn_guard = private constant [5 x i8] c"guard"
@__profn_branches.c_double_it = private constant [20 x i8] c"branches.c:double_it"
@__covrec_C75A9C6D3FEB6215u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [214 x i8] }> <{ i64 -4081778119220174315, i32 214, i64 1103564073666427386, i64 -2346833048993268106, [214 x i8] c"\03\01\01\01\12\01\05\02\09\02\09\02\09F\0D\02\09\1E\09#\05\01\11\02\09\02\09F\15\02\09F\15\02\09\05\09\00\09\02\09\17\01\1B\01\0B\02\10\03\01\00\01\01\01\06\00\0F \05\02\00\06\00\0F\05\00\10\01\83\80\80\80\08\0C\01\03\00\07F\00\0A\01\82\80\80\80\08F\01\02\042F\00\06\00\13 \0D\12\00\06\00\13\14\00\0E\00\13\0D\00\14\01\83\80\80\80\08\0D\01\03\00\10\1A\01\12\00\1B \11F\00\12\00\1B\11\00\1D\00 \11\00!\01\83\80\80\80\08\11\01\03\00\10F\01\09\00\17 \156\00\09\00\17\15\00\19\00\9A\80\80\80\08\15\00\1A\00*6\00-\002\04\05\02\14\00D?\00\17\00:\00\00B\00C \00B\00B\00C\01F\01\0F\00\10" }>, section "__llvm_covfun", comdat, align 8
@__covrec_24C90E62894EBDE0u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [93 x i8] }> <{ i64 2650665672057470432, i32 93, i64 262463375444412165, i64 -2346833048993268106, [93 x i8] c"\01\01\03\01\05\01\09\01\0D\0D\01*\01\08\02\01\01\06\00\1A \05\02\00\06\00\1A\05\00\1B\01\83\80\80\80\08\05\01\03\00\16\01\01\06\00\19 \09\06\00\06\00\19\09\00\1A\01\83\80\80\80\08\09\01\03\00\10\01\01\06\00\18 \0D\0A\00\06\00\18\0D\00\19\01\83\80\80\80\08\0D\01\03\00\1E" }>, section "__llvm_covfun", comdat, align 8
@__covrec_BCCA2EC2D5D94ADFu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [51 x i8] }> <{ i64 -4843007034937226529, i32 51, i64 11262329944, i64 -2346833048993268106, [51 x i8] c"\01\01\01\01\05\07\016\01\04\02\01\01\06\00  \05\02\00\06\00 \05\00!\01\83\80\80\80\08\05\01\03\00\16\02\00\17\01\82\80\80\80\08\02\01\02\00\0A" }>, section "__llvm_covfun", comdat, align 8
@__covrec_4D2957F45EDC634Bu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [9 x i8] }> <{ i64 5560071922040726347, i32 9, i64 24, i64 -2346833048993268106, [9 x i8] c"\01\01\00\01\01\15\01\02\02" }>, section "__llvm_covfun", comdat, align 8
@__llvm_coverage_mapping = private constant { { i32, i32, i32, i32 }, [59 x i8] } { { i32, i32, i32, i32 } { i32 0, i32 59, i32 0, i32 6 }, [59 x i8] c"\028\00,/wyq/packages/engine/src/instrument/fixtures\0Abranches.c" }, section "__llvm_covmap", align 8
@llvm.used = appending global [5 x ptr] [ptr @__covrec_C75A9C6D3FEB6215u, ptr @__covrec_24C90E62894EBDE0u, ptr @__covrec_BCCA2EC2D5D94ADFu, ptr @__covrec_4D2957F45EDC634Bu, ptr @__llvm_coverage_mapping], section "llvm.metadata"

; Function Attrs: nounwind
define hidden double @judge(i32 noundef %count, double noundef %cost) #0 !dbg !27 {
entry:
  %retval = alloca double, align 8
  %count.addr = alloca i32, align 4
  %cost.addr = alloca double, align 8
  %amount = alloca i32, align 4
  %total = alloca double, align 8
  %cleanup.dest.slot = alloca i32, align 4
  %i = alloca i32, align 4
  store i32 %count, ptr %count.addr, align 4, !tbaa !39
    #dbg_declare(ptr %count.addr, !32, !DIExpression(), !40)
  store double %cost, ptr %cost.addr, align 8, !tbaa !41
    #dbg_declare(ptr %cost.addr, !33, !DIExpression(), !43)
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 0), !dbg !44
  call void @llvm.lifetime.start.p0(ptr %amount), !dbg !45
    #dbg_declare(ptr %amount, !34, !DIExpression(), !46)
  store i32 0, ptr %amount, align 4, !dbg !47, !tbaa !39
  call void @llvm.lifetime.start.p0(ptr %total), !dbg !48
    #dbg_declare(ptr %total, !36, !DIExpression(), !49)
  store double 0.000000e+00, ptr %total, align 8, !dbg !50, !tbaa !41
  %0 = load i32, ptr %count.addr, align 4, !dbg !51, !tbaa !39
  %cmp = icmp slt i32 %0, 0, !dbg !53
  br i1 %cmp, label %if.then, label %if.end, !dbg !54

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 1), !dbg !55
  br label %skipcount, !dbg !56

do.body:                                          ; No predecessors!
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 2), !dbg !55
  br label %skipcount, !dbg !56

skipcount:                                        ; preds = %do.body, %if.then
  store i32 7, ptr @last_error, align 4, !dbg !57, !tbaa !39
  store double -1.000000e+00, ptr %retval, align 8, !dbg !59
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !59

do.cond:                                          ; No predecessors!
  br label %do.end, !dbg !60

do.end:                                           ; preds = %do.cond
  br label %if.end, !dbg !60

if.end:                                           ; preds = %do.end, %entry
  %1 = load i32, ptr %count.addr, align 4, !dbg !61, !tbaa !39
  %cmp1 = icmp sgt i32 %1, 5, !dbg !63
  br i1 %cmp1, label %if.then2, label %if.end3, !dbg !64

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 3), !dbg !65
  store i32 1, ptr %amount, align 4, !dbg !66, !tbaa !39
  br label %if.end3, !dbg !67

if.end3:                                          ; preds = %if.then2, %if.end
  call void @llvm.lifetime.start.p0(ptr %i), !dbg !68
    #dbg_declare(ptr %i, !37, !DIExpression(), !69)
  store i32 0, ptr %i, align 4, !dbg !70, !tbaa !39
  br label %for.cond, !dbg !68

for.cond:                                         ; preds = %for.inc, %if.end3
  %2 = load i32, ptr %i, align 4, !dbg !71, !tbaa !39
  %3 = load i32, ptr %count.addr, align 4, !dbg !73, !tbaa !39
  %cmp4 = icmp slt i32 %2, %3, !dbg !74
  br i1 %cmp4, label %for.body, label %for.cond.cleanup, !dbg !75

for.cond.cleanup:                                 ; preds = %for.cond
  store i32 4, ptr %cleanup.dest.slot, align 4
  call void @llvm.lifetime.end.p0(ptr %i), !dbg !76
  br label %for.end

for.body:                                         ; preds = %for.cond
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 4), !dbg !77
  %4 = load double, ptr %cost.addr, align 8, !dbg !78, !tbaa !41
  %5 = load double, ptr %total, align 8, !dbg !79, !tbaa !41
  %add = fadd double %5, %4, !dbg !80
  store double %add, ptr %total, align 8, !dbg !81, !tbaa !41
  br label %for.inc, !dbg !82

for.inc:                                          ; preds = %for.body
  %6 = load i32, ptr %i, align 4, !dbg !83, !tbaa !39
  %inc = add nsw i32 %6, 1, !dbg !84
  store i32 %inc, ptr %i, align 4, !dbg !85, !tbaa !39
  br label %for.cond, !dbg !76, !llvm.loop !86

for.end:                                          ; preds = %for.cond.cleanup
  %7 = load i32, ptr %amount, align 4, !dbg !90, !tbaa !39
  %cmp5 = icmp eq i32 %7, 1, !dbg !91
  br i1 %cmp5, label %cond.true, label %cond.false, !dbg !92

cond.true:                                        ; preds = %for.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 5), !dbg !44
  %8 = load i32, ptr %count.addr, align 4, !dbg !93, !tbaa !39
  %call = call i32 @double_it(i32 noundef %8), !dbg !94
  %conv = sitofp i32 %call to double, !dbg !94
  br label %cond.end, !dbg !90

cond.false:                                       ; preds = %for.end
  %9 = load double, ptr %total, align 8, !dbg !95, !tbaa !41
  br label %cond.end, !dbg !90

cond.end:                                         ; preds = %cond.false, %cond.true
  %cond = phi double [ %conv, %cond.true ], [ %9, %cond.false ], !dbg !96
  store double %cond, ptr %retval, align 8, !dbg !97
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !97

cleanup:                                          ; preds = %cond.end, %skipcount
  call void @llvm.lifetime.end.p0(ptr %total), !dbg !98
  call void @llvm.lifetime.end.p0(ptr %amount), !dbg !98
  %10 = load double, ptr %retval, align 8, !dbg !99
  ret double %10, !dbg !100
}

; Function Attrs: nounwind
declare void @llvm.instrprof.increment(ptr, i64, i32, i32) #1

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.start.p0(ptr captures(none)) #2

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.end.p0(ptr captures(none)) #2

; Function Attrs: nounwind
define internal i32 @double_it(i32 noundef %value) #0 !dbg !101 {
entry:
  %value.addr = alloca i32, align 4
  store i32 %value, ptr %value.addr, align 4, !tbaa !39
    #dbg_declare(ptr %value.addr, !105, !DIExpression(), !106)
  call void @llvm.instrprof.increment(ptr @__profn_branches.c_double_it, i64 24, i32 1, i32 0), !dbg !107
  %0 = load i32, ptr %value.addr, align 4, !dbg !108, !tbaa !39
  %mul = mul nsw i32 %0, 2, !dbg !109
  ret i32 %mul, !dbg !110
}

; Function Attrs: nounwind
define hidden i32 @advance(ptr noundef %scan, i32 noundef %last, i32 noundef %direction) #0 !dbg !111 {
entry:
  %scan.addr = alloca ptr, align 4
  %last.addr = alloca i32, align 4
  %direction.addr = alloca i32, align 4
  store ptr %scan, ptr %scan.addr, align 4, !tbaa !127
    #dbg_declare(ptr %scan.addr, !124, !DIExpression(), !130)
  store i32 %last, ptr %last.addr, align 4, !tbaa !39
    #dbg_declare(ptr %last.addr, !125, !DIExpression(), !131)
  store i32 %direction, ptr %direction.addr, align 4, !tbaa !39
    #dbg_declare(ptr %direction.addr, !126, !DIExpression(), !132)
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 0), !dbg !133
  %0 = load ptr, ptr %scan.addr, align 4, !dbg !134, !tbaa !127
  %position = getelementptr inbounds nuw i8, ptr %0, i32 0, !dbg !136
  %1 = load i32, ptr %position, align 4, !dbg !137, !tbaa !138
  %inc = add nsw i32 %1, 1, !dbg !140
  store i32 %inc, ptr %position, align 4, !dbg !141, !tbaa !138
  %cmp = icmp sgt i32 %inc, 3, !dbg !142
  br i1 %cmp, label %if.then, label %if.end, !dbg !143

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 1), !dbg !144
  %2 = load ptr, ptr %scan.addr, align 4, !dbg !145, !tbaa !127
  %amount = getelementptr inbounds nuw i8, ptr %2, i32 12, !dbg !146
  store i32 1, ptr %amount, align 4, !dbg !147, !tbaa !148
  br label %if.end, !dbg !145

if.end:                                           ; preds = %if.then, %entry
  %3 = load ptr, ptr %scan.addr, align 4, !dbg !149, !tbaa !127
  %block = getelementptr inbounds nuw i8, ptr %3, i32 4, !dbg !151
  %4 = load i32, ptr %block, align 4, !dbg !151, !tbaa !152
  %5 = load i32, ptr %last.addr, align 4, !dbg !153, !tbaa !39
  %cmp1 = icmp ne i32 %4, %5, !dbg !154
  br i1 %cmp1, label %if.then2, label %if.end5, !dbg !155

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 2), !dbg !156
  %6 = load ptr, ptr %scan.addr, align 4, !dbg !157, !tbaa !127
  %block3 = getelementptr inbounds nuw i8, ptr %6, i32 4, !dbg !158
  %7 = load i32, ptr %block3, align 4, !dbg !159, !tbaa !152
  %inc4 = add i32 %7, 1, !dbg !160
  store i32 %inc4, ptr %block3, align 4, !dbg !161, !tbaa !152
  br label %if.end5, !dbg !157

if.end5:                                          ; preds = %if.then2, %if.end
  %8 = load ptr, ptr %scan.addr, align 4, !dbg !162, !tbaa !127
  %block6 = getelementptr inbounds nuw i8, ptr %8, i32 4, !dbg !164
  %9 = load i32, ptr %block6, align 4, !dbg !164, !tbaa !152
  %10 = load i32, ptr %last.addr, align 4, !dbg !165, !tbaa !39
  %cmp7 = icmp ugt i32 %9, %10, !dbg !166
  br i1 %cmp7, label %if.then8, label %if.end10, !dbg !167

if.then8:                                         ; preds = %if.end5
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 3), !dbg !168
  %11 = load i32, ptr %direction.addr, align 4, !dbg !169, !tbaa !39
  %12 = load ptr, ptr %scan.addr, align 4, !dbg !170, !tbaa !127
  %direction9 = getelementptr inbounds nuw i8, ptr %12, i32 8, !dbg !171
  store i32 %11, ptr %direction9, align 4, !dbg !172, !tbaa !173
  br label %if.end10, !dbg !170

if.end10:                                         ; preds = %if.then8, %if.end5
  %13 = load ptr, ptr %scan.addr, align 4, !dbg !174, !tbaa !127
  %block11 = getelementptr inbounds nuw i8, ptr %13, i32 4, !dbg !175
  %14 = load i32, ptr %block11, align 4, !dbg !176, !tbaa !152
  ret i32 %14, !dbg !177
}

; Function Attrs: nounwind
define hidden i32 @guard(ptr noundef %place) #0 !dbg !178 {
entry:
  %retval = alloca i32, align 4
  %place.addr = alloca ptr, align 4
  store ptr %place, ptr %place.addr, align 4, !tbaa !184
    #dbg_declare(ptr %place.addr, !183, !DIExpression(), !185)
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 0), !dbg !186
  %0 = load ptr, ptr %place.addr, align 4, !dbg !187, !tbaa !184
  %call = call i32 @__sigsetjmp(ptr noundef %0, i32 noundef 0) #4, !dbg !189
  %cmp = icmp eq i32 %call, 0, !dbg !190
  br i1 %cmp, label %if.then, label %if.end, !dbg !191

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 1), !dbg !192
  %call1 = call i32 @double_it(i32 noundef 1), !dbg !193
  store i32 %call1, ptr %retval, align 4, !dbg !194
  br label %return, !dbg !194

if.end:                                           ; preds = %entry
  store i32 0, ptr %retval, align 4, !dbg !195
  br label %return, !dbg !195

return:                                           ; preds = %if.end, %if.then
  %1 = load i32, ptr %retval, align 4, !dbg !196
  ret i32 %1, !dbg !197
}

; Function Attrs: returns_twice
declare !dbg !198 i32 @__sigsetjmp(ptr noundef, i32 noundef) #3

attributes #0 = { nounwind "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #1 = { nounwind }
attributes #2 = { nocallback nofree nosync nounwind willreturn memory(argmem: readwrite) }
attributes #3 = { returns_twice "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #4 = { returns_twice }

!llvm.dbg.cu = !{!2}
!llvm.module.flags = !{!16, !17, !18, !19, !20}
!llvm.ident = !{!21}
!llvm.errno.tbaa = !{!22}

!0 = !DIGlobalVariableExpression(var: !1, expr: !DIExpression())
!1 = distinct !DIGlobalVariable(name: "last_error", scope: !2, file: !3, line: 17, type: !11, isLocal: false, isDefinition: true)
!2 = distinct !DICompileUnit(language: DW_LANG_C11, file: !3, producer: "clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)", isOptimized: true, runtimeVersion: 0, emissionKind: FullDebug, enums: !4, globals: !15, splitDebugInlining: false, nameTableKind: None)
!3 = !DIFile(filename: "branches.c", directory: "/wyq/packages/engine/src/instrument/fixtures")
!4 = !{!5, !10}
!5 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 4, baseType: !6, size: 32, elements: !7)
!6 = !DIBasicType(name: "unsigned int", size: 32, encoding: DW_ATE_unsigned)
!7 = !{!8, !9}
!8 = !DIEnumerator(name: "FEW", value: 0)
!9 = !DIEnumerator(name: "MANY", value: 1)
!10 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 5, baseType: !11, size: 32, elements: !12)
!11 = !DIBasicType(name: "int", size: 32, encoding: DW_ATE_signed)
!12 = !{!13, !14}
!13 = !DIEnumerator(name: "BACKWARD", value: -1)
!14 = !DIEnumerator(name: "FORWARD", value: 1)
!15 = !{!0}
!16 = !{i32 2, !"EnableValueProfiling", i32 0}
!17 = !{i32 7, !"Dwarf Version", i32 4}
!18 = !{i32 2, !"Debug Info Version", i32 3}
!19 = !{i32 1, !"exception-model", !"wasm"}
!20 = !{i32 2, !"debugger-tuning", !"gdb"}
!21 = !{!"clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)"}
!22 = !{!23, !24, i64 0}
!23 = !{!"__libc_errno", !24, i64 0}
!24 = !{!"int", !25, i64 0}
!25 = !{!"omnipotent char", !26, i64 0}
!26 = !{!"Simple C/C++ TBAA"}
!27 = distinct !DISubprogram(name: "judge", scope: !3, file: !3, line: 26, type: !28, scopeLine: 27, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !31, keyInstructions: true)
!28 = !DISubroutineType(types: !29)
!29 = !{!30, !11, !30}
!30 = !DIBasicType(name: "double", size: 64, encoding: DW_ATE_float)
!31 = !{!32, !33, !34, !36, !37}
!32 = !DILocalVariable(name: "count", arg: 1, scope: !27, file: !3, line: 26, type: !11)
!33 = !DILocalVariable(name: "cost", arg: 2, scope: !27, file: !3, line: 26, type: !30)
!34 = !DILocalVariable(name: "amount", scope: !27, file: !3, line: 28, type: !35)
!35 = !DIDerivedType(tag: DW_TAG_typedef, name: "Amount", file: !3, line: 4, baseType: !5)
!36 = !DILocalVariable(name: "total", scope: !27, file: !3, line: 29, type: !30)
!37 = !DILocalVariable(name: "i", scope: !38, file: !3, line: 35, type: !11)
!38 = distinct !DILexicalBlock(scope: !27, file: !3, line: 35, column: 2)
!39 = !{!24, !24, i64 0}
!40 = !DILocation(line: 26, column: 11, scope: !27)
!41 = !{!42, !42, i64 0}
!42 = !{!"double", !25, i64 0}
!43 = !DILocation(line: 26, column: 25, scope: !27)
!44 = !DILocation(line: 0, scope: !27)
!45 = !DILocation(line: 28, column: 2, scope: !27)
!46 = !DILocation(line: 28, column: 10, scope: !27)
!47 = !DILocation(line: 28, column: 10, scope: !27, atomGroup: 1, atomRank: 1)
!48 = !DILocation(line: 29, column: 2, scope: !27)
!49 = !DILocation(line: 29, column: 10, scope: !27)
!50 = !DILocation(line: 29, column: 10, scope: !27, atomGroup: 2, atomRank: 1)
!51 = !DILocation(line: 31, column: 6, scope: !52)
!52 = distinct !DILexicalBlock(scope: !27, file: !3, line: 31, column: 6)
!53 = !DILocation(line: 31, column: 12, scope: !52, atomGroup: 3, atomRank: 2)
!54 = !DILocation(line: 31, column: 12, scope: !52, atomGroup: 3, atomRank: 1)
!55 = !DILocation(line: 0, scope: !52)
!56 = !DILocation(line: 32, column: 3, scope: !52)
!57 = !DILocation(line: 32, column: 3, scope: !58, atomGroup: 4, atomRank: 1)
!58 = distinct !DILexicalBlock(scope: !52, file: !3, line: 32, column: 3)
!59 = !DILocation(line: 32, column: 3, scope: !58, atomGroup: 5, atomRank: 1)
!60 = !DILocation(line: 32, column: 3, scope: !58)
!61 = !DILocation(line: 33, column: 6, scope: !62)
!62 = distinct !DILexicalBlock(scope: !27, file: !3, line: 33, column: 6)
!63 = !DILocation(line: 33, column: 12, scope: !62, atomGroup: 6, atomRank: 2)
!64 = !DILocation(line: 33, column: 12, scope: !62, atomGroup: 6, atomRank: 1)
!65 = !DILocation(line: 0, scope: !62)
!66 = !DILocation(line: 34, column: 10, scope: !62, atomGroup: 7, atomRank: 1)
!67 = !DILocation(line: 34, column: 3, scope: !62)
!68 = !DILocation(line: 35, column: 7, scope: !38)
!69 = !DILocation(line: 35, column: 11, scope: !38)
!70 = !DILocation(line: 35, column: 11, scope: !38, atomGroup: 8, atomRank: 1)
!71 = !DILocation(line: 35, column: 18, scope: !72)
!72 = distinct !DILexicalBlock(scope: !38, file: !3, line: 35, column: 2)
!73 = !DILocation(line: 35, column: 22, scope: !72)
!74 = !DILocation(line: 35, column: 20, scope: !72, atomGroup: 9, atomRank: 1)
!75 = !DILocation(line: 35, column: 2, scope: !38, atomGroup: 10, atomRank: 1)
!76 = !DILocation(line: 35, column: 2, scope: !72)
!77 = !DILocation(line: 0, scope: !72)
!78 = !DILocation(line: 36, column: 12, scope: !72)
!79 = !DILocation(line: 36, column: 9, scope: !72)
!80 = !DILocation(line: 36, column: 9, scope: !72, atomGroup: 11, atomRank: 2)
!81 = !DILocation(line: 36, column: 9, scope: !72, atomGroup: 11, atomRank: 1)
!82 = !DILocation(line: 36, column: 3, scope: !72, atomGroup: 13, atomRank: 1)
!83 = !DILocation(line: 35, column: 30, scope: !72)
!84 = !DILocation(line: 35, column: 30, scope: !72, atomGroup: 12, atomRank: 2)
!85 = !DILocation(line: 35, column: 30, scope: !72, atomGroup: 12, atomRank: 1)
!86 = distinct !{!86, !87, !88, !89}
!87 = !DILocation(line: 35, column: 2, scope: !38)
!88 = !DILocation(line: 36, column: 12, scope: !38)
!89 = !{!"llvm.loop.mustprogress"}
!90 = !DILocation(line: 37, column: 9, scope: !27)
!91 = !DILocation(line: 37, column: 16, scope: !27, atomGroup: 15, atomRank: 2)
!92 = !DILocation(line: 37, column: 9, scope: !27, atomGroup: 15, atomRank: 1)
!93 = !DILocation(line: 37, column: 36, scope: !27)
!94 = !DILocation(line: 37, column: 26, scope: !27)
!95 = !DILocation(line: 37, column: 45, scope: !27)
!96 = !DILocation(line: 37, column: 9, scope: !27, atomGroup: 14, atomRank: 2)
!97 = !DILocation(line: 37, column: 2, scope: !27, atomGroup: 14, atomRank: 1)
!98 = !DILocation(line: 38, column: 1, scope: !27)
!99 = !DILocation(line: 38, column: 1, scope: !27, atomGroup: 16, atomRank: 2)
!100 = !DILocation(line: 38, column: 1, scope: !27, atomGroup: 16, atomRank: 1)
!101 = distinct !DISubprogram(name: "double_it", scope: !3, file: !3, line: 20, type: !102, scopeLine: 21, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagLocalToUnit | DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !104, keyInstructions: true)
!102 = !DISubroutineType(types: !103)
!103 = !{!11, !11}
!104 = !{!105}
!105 = !DILocalVariable(name: "value", arg: 1, scope: !101, file: !3, line: 20, type: !11)
!106 = !DILocation(line: 20, column: 15, scope: !101)
!107 = !DILocation(line: 0, scope: !101)
!108 = !DILocation(line: 22, column: 9, scope: !101)
!109 = !DILocation(line: 22, column: 15, scope: !101, atomGroup: 1, atomRank: 2)
!110 = !DILocation(line: 22, column: 2, scope: !101, atomGroup: 1, atomRank: 1)
!111 = distinct !DISubprogram(name: "advance", scope: !3, file: !3, line: 41, type: !112, scopeLine: 42, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !123, keyInstructions: true)
!112 = !DISubroutineType(types: !113)
!113 = !{!6, !114, !6, !121}
!114 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !115, size: 32)
!115 = !DIDerivedType(tag: DW_TAG_typedef, name: "Scan", file: !3, line: 13, baseType: !116)
!116 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Scan", file: !3, line: 7, size: 128, elements: !117)
!117 = !{!118, !119, !120, !122}
!118 = !DIDerivedType(tag: DW_TAG_member, name: "position", scope: !116, file: !3, line: 9, baseType: !11, size: 32)
!119 = !DIDerivedType(tag: DW_TAG_member, name: "block", scope: !116, file: !3, line: 10, baseType: !6, size: 32, offset: 32)
!120 = !DIDerivedType(tag: DW_TAG_member, name: "direction", scope: !116, file: !3, line: 11, baseType: !121, size: 32, offset: 64)
!121 = !DIDerivedType(tag: DW_TAG_typedef, name: "Direction", file: !3, line: 5, baseType: !10)
!122 = !DIDerivedType(tag: DW_TAG_member, name: "amount", scope: !116, file: !3, line: 12, baseType: !35, size: 32, offset: 96)
!123 = !{!124, !125, !126}
!124 = !DILocalVariable(name: "scan", arg: 1, scope: !111, file: !3, line: 41, type: !114)
!125 = !DILocalVariable(name: "last", arg: 2, scope: !111, file: !3, line: 41, type: !6)
!126 = !DILocalVariable(name: "direction", arg: 3, scope: !111, file: !3, line: 41, type: !121)
!127 = !{!128, !128, i64 0}
!128 = !{!"p1 _ZTS4Scan", !129, i64 0}
!129 = !{!"any pointer", !25, i64 0}
!130 = !DILocation(line: 41, column: 15, scope: !111)
!131 = !DILocation(line: 41, column: 34, scope: !111)
!132 = !DILocation(line: 41, column: 50, scope: !111)
!133 = !DILocation(line: 0, scope: !111)
!134 = !DILocation(line: 43, column: 8, scope: !135)
!135 = distinct !DILexicalBlock(scope: !111, file: !3, line: 43, column: 6)
!136 = !DILocation(line: 43, column: 14, scope: !135)
!137 = !DILocation(line: 43, column: 6, scope: !135)
!138 = !{!139, !24, i64 0}
!139 = !{!"Scan", !24, i64 0, !24, i64 4, !24, i64 8, !24, i64 12}
!140 = !DILocation(line: 43, column: 6, scope: !135, atomGroup: 1, atomRank: 2)
!141 = !DILocation(line: 43, column: 6, scope: !135, atomGroup: 1, atomRank: 1)
!142 = !DILocation(line: 43, column: 23, scope: !135, atomGroup: 2, atomRank: 2)
!143 = !DILocation(line: 43, column: 23, scope: !135, atomGroup: 2, atomRank: 1)
!144 = !DILocation(line: 0, scope: !135)
!145 = !DILocation(line: 44, column: 3, scope: !135)
!146 = !DILocation(line: 44, column: 9, scope: !135)
!147 = !DILocation(line: 44, column: 16, scope: !135, atomGroup: 3, atomRank: 1)
!148 = !{!139, !24, i64 12}
!149 = !DILocation(line: 45, column: 6, scope: !150)
!150 = distinct !DILexicalBlock(scope: !111, file: !3, line: 45, column: 6)
!151 = !DILocation(line: 45, column: 12, scope: !150)
!152 = !{!139, !24, i64 4}
!153 = !DILocation(line: 45, column: 21, scope: !150)
!154 = !DILocation(line: 45, column: 18, scope: !150, atomGroup: 4, atomRank: 2)
!155 = !DILocation(line: 45, column: 18, scope: !150, atomGroup: 4, atomRank: 1)
!156 = !DILocation(line: 0, scope: !150)
!157 = !DILocation(line: 46, column: 3, scope: !150)
!158 = !DILocation(line: 46, column: 9, scope: !150)
!159 = !DILocation(line: 46, column: 14, scope: !150)
!160 = !DILocation(line: 46, column: 14, scope: !150, atomGroup: 5, atomRank: 2)
!161 = !DILocation(line: 46, column: 14, scope: !150, atomGroup: 5, atomRank: 1)
!162 = !DILocation(line: 47, column: 6, scope: !163)
!163 = distinct !DILexicalBlock(scope: !111, file: !3, line: 47, column: 6)
!164 = !DILocation(line: 47, column: 12, scope: !163)
!165 = !DILocation(line: 47, column: 20, scope: !163)
!166 = !DILocation(line: 47, column: 18, scope: !163, atomGroup: 6, atomRank: 2)
!167 = !DILocation(line: 47, column: 18, scope: !163, atomGroup: 6, atomRank: 1)
!168 = !DILocation(line: 0, scope: !163)
!169 = !DILocation(line: 48, column: 21, scope: !163, atomGroup: 7, atomRank: 2)
!170 = !DILocation(line: 48, column: 3, scope: !163)
!171 = !DILocation(line: 48, column: 9, scope: !163)
!172 = !DILocation(line: 48, column: 19, scope: !163, atomGroup: 7, atomRank: 1)
!173 = !{!139, !24, i64 8}
!174 = !DILocation(line: 49, column: 9, scope: !111)
!175 = !DILocation(line: 49, column: 15, scope: !111)
!176 = !DILocation(line: 49, column: 15, scope: !111, atomGroup: 8, atomRank: 2)
!177 = !DILocation(line: 49, column: 2, scope: !111, atomGroup: 8, atomRank: 1)
!178 = distinct !DISubprogram(name: "guard", scope: !3, file: !3, line: 53, type: !179, scopeLine: 54, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !182, keyInstructions: true)
!179 = !DISubroutineType(types: !180)
!180 = !{!11, !181}
!181 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: null, size: 32)
!182 = !{!183}
!183 = !DILocalVariable(name: "place", arg: 1, scope: !178, file: !3, line: 53, type: !181)
!184 = !{!129, !129, i64 0}
!185 = !DILocation(line: 53, column: 13, scope: !178)
!186 = !DILocation(line: 0, scope: !178)
!187 = !DILocation(line: 55, column: 18, scope: !188)
!188 = distinct !DILexicalBlock(scope: !178, file: !3, line: 55, column: 6)
!189 = !DILocation(line: 55, column: 6, scope: !188)
!190 = !DILocation(line: 55, column: 28, scope: !188, atomGroup: 1, atomRank: 2)
!191 = !DILocation(line: 55, column: 28, scope: !188, atomGroup: 1, atomRank: 1)
!192 = !DILocation(line: 0, scope: !188)
!193 = !DILocation(line: 56, column: 10, scope: !188, atomGroup: 2, atomRank: 2)
!194 = !DILocation(line: 56, column: 3, scope: !188, atomGroup: 2, atomRank: 1)
!195 = !DILocation(line: 57, column: 2, scope: !178, atomGroup: 3, atomRank: 1)
!196 = !DILocation(line: 58, column: 1, scope: !178, atomGroup: 4, atomRank: 2)
!197 = !DILocation(line: 58, column: 1, scope: !178, atomGroup: 4, atomRank: 1)
!198 = !DISubprogram(name: "__sigsetjmp", scope: !3, file: !3, line: 15, type: !199, flags: DIFlagPrototyped, spFlags: DISPFlagOptimized)
!199 = !DISubroutineType(types: !200)
!200 = !{!11, !181, !11}
